import { RoutinesCard } from '../components/RoutinesCard';
import { Deferred } from '../components/Deferred';
import React, { useEffect, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Text } from '../components/AppText';
import { TouchableOpacity } from '../components/Touchable';
import { useFitnessApp } from '../navigation/FitnessAppContext';
import { useAppTheme } from '../theme/appTheme';
import { MUSCLE_GROUPS_META } from '../data/exercisesData';
import { ExerciseVisualCard } from '../components/ExerciseVisualCard';
import { VoiceWorkoutModal } from '../components/VoiceWorkoutModal';
import { FoodScannerModal } from '../components/FoodScannerModal';
import { MuscleGainPlanModal } from '../components/MuscleGainPlanModal';
import { WorkoutSetupModal } from '../components/WorkoutSetupModal';
import { describeSetup, estimateWorkoutMinutes } from '../utils/workoutPlanner';
import { NutritionInsightCard } from '../components/NutritionInsightCard';
import { TrainingInsightCard } from '../components/TrainingInsightCard';
import { AppIcon, IconName } from '../components/AppIcon';
import { Skeleton, SkeletonGroup } from '../components/Skeleton';
import { ExerciseDetailModal } from './ExerciseDetailModal';
import { Exercise } from '../types/fitness';
import { currentStreak, formatDayHeading, localDateISO } from '../utils/date';
import { useTodayISO } from '../hooks/useTodayISO';
import { waterOn } from '../utils/water';
import { FitnessTodayHero, litres } from '../components/FitnessTodayHero';
import { KCAL_COLOR, MACRO_COLORS, WATER_COLOR } from '../theme/fitnessColors';
import { cmpStr, plural } from '../utils/fastFormat';
import { haptic } from '../utils/haptics';
import { useHisabAction } from '../navigation/HisabAppContext';

const DAYS_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const WATER_STEP_ML = 250;
/** Most glasses drawn in the water bar; a bigger target makes each one hold more. */
const MAX_GLASSES = 14;

/** Dates (YYYY-MM-DD) of the current Sunday-to-Saturday week, matching the split's day indexes. */
function currentWeekDates() {
  const now = new Date();
  return DAYS_SHORT.map((_, index) => {
    const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() - now.getDay() + index);
    return localDateISO(date);
  });
}

const formatVolume = (kg: number) => (kg >= 1000 ? `${(kg / 1000).toFixed(1)}t` : `${Math.round(kg)} kg`);

export const TodayWorkoutScreen = ({ navigation }: any) => {
  const theme = useAppTheme();
  const showToast = useHisabAction('showToast');
  const {
    weeklySplit,
    activeWorkout,
    startWorkout,
    profile,
    exercises,
    workoutHistory,
    sendAICoachQuery,
    logWeight,
    logWater,
    isLoading,
    planSetupRequested,
    setPlanSetupRequested,
    pendingBackup,
    backUpFitnessNow,
    routines,
  } = useFitnessApp();

  // Follows the clock, so a screen left open overnight moves on to the new day.
  const todayISO = useTodayISO();
  const todayIndex = new Date(`${todayISO}T12:00:00`).getDay();
  const [selectedDayIndex, setSelectedDayIndex] = useState(todayIndex);
  // A new day selects the new day, so Start never begins yesterday's workout.
  useEffect(() => {
    setSelectedDayIndex(todayIndex);
  }, [todayIndex]);
  const [voiceModalVisible, setVoiceModalVisible] = useState(false);
  const [foodScannerVisible, setFoodScannerVisible] = useState(false);
  const [foodScannerTab, setFoodScannerTab] = useState<'photo' | 'text'>('photo');
  const [planVisible, setPlanVisible] = useState(false);
  const [setupVisible, setSetupVisible] = useState(false);
  // Which pop-ups have been opened at least once (they are built then, not when Today opens).
  const [opened, setOpened] = useState({ scanner: false, plan: false, setup: false });
  if ((foodScannerVisible && !opened.scanner) || (planVisible && !opened.plan) || (setupVisible && !opened.setup)) {
    setOpened({ scanner: opened.scanner || foodScannerVisible, plan: opened.plan || planVisible, setup: opened.setup || setupVisible });
  }

  // Straight after onboarding, open the plan builder once.
  useEffect(() => {
    if (!planSetupRequested) return;
    setPlanSetupRequested(false);
    setSetupVisible(true);
  }, [planSetupRequested, setPlanSetupRequested]);
  const [selectedExercise, setSelectedExercise] = useState<Exercise | null>(null);

  const selectedDay = weeklySplit.find(d => d.dayIndex === selectedDayIndex) || weeklySplit[0];
  const isToday = selectedDayIndex === todayIndex;
  const hasPlan = weeklySplit.some(d => !d.isRestDay && d.exerciseIds.length > 0);

  const scheduledExercises = useMemo(
    () => selectedDay.exerciseIds.map(id => exercises.find(e => e.id === id)).filter((e): e is Exercise => !!e),
    [selectedDay, exercises]
  );

  // Recomputed when the date changes, e.g. the app stays open past midnight.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const weekDates = useMemo(() => currentWeekDates(), [todayISO]);
  const completed = useMemo(() => workoutHistory.filter(w => w.isCompleted), [workoutHistory]);
  const weekStats = useMemo(() => {
    const inWeek = completed.filter(w => weekDates.includes(w.date));
    return {
      trainedDates: new Set(inWeek.map(w => w.date)),
      sessions: inWeek.length,
      minutes: inWeek.reduce((sum, w) => sum + (w.durationMinutes || 0), 0),
      volume: inWeek.reduce((sum, w) => sum + (w.totalVolumeKg || 0), 0),
      // Training days this week from the plan and from routines, each day once. Days before the
      // plan or routine was made don't count towards this week's target.
      planned: weekDates.filter((date, idx) => {
        const day = weeklySplit.find(d => d.dayIndex === idx);
        const planDay = !!day && !day.isRestDay && day.exerciseIds.length > 0 && (!profile.planStartDate || date >= profile.planStartDate);
        return planDay || routines.some(r => r.days.includes(idx) && r.exerciseIds.length > 0 && date >= (r.createdAt || '').slice(0, 10));
      }).length,
    };
  }, [completed, weekDates, weeklySplit, profile.planStartDate, routines]);
  const recentWorkouts = useMemo(() => [...completed].sort((a, b) => cmpStr(b.date, a.date)).slice(0, 3), [completed]);
  const trainedToday = weekStats.trainedDates.has(todayISO);

  const waterToday = waterOn(profile, todayISO);
  const estMinutes = estimateWorkoutMinutes(selectedDay.exerciseIds, selectedDay.prescriptions);
  const heroStats = [
    { label: 'Day streak', value: `${currentStreak(profile.lastWorkoutDate, profile.streakDays)}` },
    { label: 'This week', value: weekStats.planned ? `${weekStats.sessions}/${weekStats.planned}` : `${weekStats.sessions}` },
    { label: 'Week volume', value: formatVolume(weekStats.volume) },
  ];
  // Training days (plan or routine) get a dot in the week strip.
  const isTrainingDay = (idx: number) => {
    const day = weeklySplit.find(d => d.dayIndex === idx);
    return (!!day && !day.isRestDay && day.exerciseIds.length > 0) || routines.some(r => r.days.includes(idx) && r.exerciseIds.length > 0);
  };

  const waterTarget = profile.dailyWaterTargetMl || 0;
  const glasses = Math.max(1, Math.min(MAX_GLASSES, Math.round(waterTarget / WATER_STEP_ML) || 1));
  const glassMl = waterTarget > 0 ? waterTarget / glasses : WATER_STEP_ML;
  const glassesFull = Math.min(glasses, Math.floor(waterToday / glassMl + 1e-6));
  const glassesLeft = Math.ceil(Math.max(0, waterTarget - waterToday) / WATER_STEP_ML);

  const handleStartWorkout = () => {
    if (!activeWorkout) startWorkout(selectedDay.splitTitle, selectedDay.exerciseIds, selectedDay.targetMuscles, selectedDay.prescriptions);
    navigation.navigate('ActiveWorkout');
  };

  const openFood = (tab: 'photo' | 'text') => {
    setFoodScannerTab(tab);
    setFoodScannerVisible(true);
  };
  const addGlass = () => {
    logWater(WATER_STEP_ML);
    haptic.success();
    const total = waterToday + WATER_STEP_ML;
    showToast({ type: 'success', message: waterTarget ? `Water: ${litres(total)} of ${litres(waterTarget)} L` : `Water: ${litres(total)} L today` });
  };

  // Progress and Coach have their own tabs, so these are things done many times a day.
  const quickActions: { label: string; icon: IconName; tint: string; onPress: () => void }[] = [
    { label: 'Scan food', icon: 'scan', tint: KCAL_COLOR, onPress: () => openFood('photo') },
    { label: 'Type food', icon: 'edit', tint: theme.primary, onPress: () => openFood('text') },
    { label: 'Voice log', icon: 'voice', tint: MACRO_COLORS.protein, onPress: () => setVoiceModalVisible(true) },
    { label: 'Add water', icon: 'water', tint: WATER_COLOR, onPress: addGlass },
  ];

  const card = [styles.card, { backgroundColor: theme.surface, borderColor: theme.borderSoft }];

  if (isLoading) return <TodaySkeleton />;

  return (
    <View style={[styles.container, { backgroundColor: theme.bg }]}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
        {pendingBackup > 0 ? (
          <TouchableOpacity
            onPress={backUpFitnessNow}
            activeOpacity={0.8}
            style={[styles.backupBanner, { backgroundColor: theme.warningSoft, borderColor: theme.warning }]}
            accessibilityRole="button"
            accessibilityLabel="Fitness data not backed up yet. Back up now"
          >
            <Text style={[styles.backupBannerText, { color: theme.text }]} numberOfLines={2}>⚠ Some fitness data is not backed up yet</Text>
            <Text style={[styles.backupBannerAction, { color: theme.primary }]}>Back up now</Text>
          </TouchableOpacity>
        ) : null}
        <FitnessTodayHero stats={heroStats} />
        {activeWorkout ? (
          <TouchableOpacity
            activeOpacity={0.85}
            style={[styles.resumeBanner, { backgroundColor: theme.primary }]}
            onPress={() => navigation.navigate('ActiveWorkout')}
          >
            <View style={styles.liveDot} />
            <View style={{ flex: 1 }}>
              <Text style={styles.resumeTitle}>Workout in progress</Text>
              <Text style={styles.resumeSub} numberOfLines={1}>
                {activeWorkout.title} · {plural(activeWorkout.exercises.length, 'exercise')}
              </Text>
            </View>
            <Text style={styles.resumeAction}>Resume ›</Text>
          </TouchableOpacity>
        ) : null}

        {/* Home / gym setup: prompt until done, then a compact row to change it */}
        {!profile.trainingLocation && hasPlan ? (
          <TouchableOpacity activeOpacity={0.85} onPress={() => setSetupVisible(true)} style={[card, styles.setupPrompt, { borderColor: theme.primary }]}>
            <Text style={styles.planPromoEmoji}>🏠🏋️</Text>
            <View style={{ flex: 1 }}>
              <Text style={[styles.cardTitle, { color: theme.text }]}>Home or gym? Build your plan</Text>
              <Text style={[styles.emptySub, { color: theme.muted, textAlign: 'left', marginTop: 2 }]}>
                Tell us where you train and scan or tick your equipment. We'll make your full weekly plan.
              </Text>
            </View>
            <AppIcon name="chevron-right" size={14} color={theme.primary} />
          </TouchableOpacity>
        ) : null}

        {/* Week strip */}
        <View style={[styles.weekRow, { backgroundColor: theme.surface, borderColor: theme.borderSoft }]}>
          {DAYS_SHORT.map((dayName, idx) => {
            const selected = selectedDayIndex === idx;
            const isTodayCell = idx === todayIndex;
            const trained = weekStats.trainedDates.has(weekDates[idx]);
            const training = isTrainingDay(idx);
            return (
              <TouchableOpacity
                key={dayName}
                activeOpacity={0.75}
                onPress={() => setSelectedDayIndex(idx)}
                style={[styles.dayCell, { backgroundColor: selected ? theme.primary : isTodayCell ? theme.primarySoft : 'transparent' }]}
                accessibilityRole="button"
                accessibilityState={{ selected }}
                accessibilityLabel={`${dayName} ${Number(weekDates[idx].slice(8))}${isTodayCell ? ', today' : ''}${trained ? ', trained' : training ? ', training day' : ', rest day'}`}
              >
                <Text style={[styles.dayName, { color: selected ? 'rgba(255,255,255,0.8)' : isTodayCell ? theme.primary : theme.subtle }]}>{dayName}</Text>
                <Text style={[styles.dayDate, { color: selected ? '#ffffff' : isTodayCell ? theme.primary : theme.text }]}>{Number(weekDates[idx].slice(8))}</Text>
                <View
                  style={[
                    styles.dayMark,
                    {
                      backgroundColor: trained
                        ? selected ? '#ffffff' : theme.success
                        : training ? (selected ? 'rgba(255,255,255,0.45)' : theme.border) : 'transparent',
                    },
                  ]}
                />
              </TouchableOpacity>
            );
          })}
        </View>

        {/* The person's own routines, with today's as a checklist */}
        <RoutinesCard onOpenWorkout={() => navigation.navigate('ActiveWorkout')} />

        {/* Plan card. With routines but no plan, a one-line offer is enough: the routines are the plan. */}
        {!hasPlan && routines.length > 0 ? (
          <TouchableOpacity
            activeOpacity={0.8}
            onPress={() => setSetupVisible(true)}
            style={[styles.setupRow, { backgroundColor: theme.surface, borderColor: theme.borderSoft, marginTop: 0 }]}
            accessibilityRole="button"
            accessibilityLabel="Build a full weekly workout plan"
          >
            <AppIcon name="calendar" size={19} color={theme.primary} />
            <Text style={[styles.setupRowText, { color: theme.text }]} numberOfLines={1}>Want a full weekly plan?</Text>
            <Text style={[styles.cardLink, { color: theme.primary }]}>Build one ›</Text>
          </TouchableOpacity>
        ) : (
          <View style={[styles.planCard, { backgroundColor: theme.surface, borderColor: theme.border }]}>
            <View style={[styles.planGlow, { backgroundColor: theme.primary }]} />
            <Text style={[styles.planEyebrow, { color: theme.primary }]}>
              {!hasPlan ? 'GET STARTED' : isToday ? (trainedToday ? 'TODAY · DONE ✓' : "TODAY'S PLAN") : `${selectedDay.dayName.toUpperCase()}'S PLAN`}
            </Text>
            <Text style={[styles.planTitle, { color: theme.text }]} numberOfLines={2}>
              {!hasPlan ? 'No workout plan yet' : selectedDay.isRestDay || scheduledExercises.length === 0 ? 'Rest & recovery' : selectedDay.splitTitle}
            </Text>
            {!hasPlan ? (
              <>
                <Text style={[styles.planMeta, { color: theme.muted }]}>
                  Tell us where you train (home or gym) and what equipment you have. We'll build your full week with sets and reps.
                </Text>
                <TouchableOpacity activeOpacity={0.85} style={[styles.planButton, { backgroundColor: theme.primary, marginTop: 14 }]} onPress={() => setSetupVisible(true)}>
                  <AppIcon name="plus" size={14} color="#ffffff" />
                  <Text style={[styles.planButtonText, { color: '#ffffff' }]}>Build my workout plan</Text>
                </TouchableOpacity>
              </>
            ) : selectedDay.isRestDay || scheduledExercises.length === 0 ? (
              <Text style={[styles.planMeta, { color: theme.muted }]}>Stretch, walk and hydrate. Muscles grow while you recover.</Text>
            ) : (
              <>
                <Text style={[styles.planMeta, { color: theme.muted }]}>
                  {plural(scheduledExercises.length, 'exercise')} · ~{estMinutes} min
                </Text>
                <View style={styles.muscleRow}>
                  {selectedDay.targetMuscles.map(mg => {
                    const meta = MUSCLE_GROUPS_META.find(m => m.id === mg);
                    return (
                      <View key={mg} style={[styles.musclePill, { backgroundColor: theme.primarySoft }]}>
                        <Text style={[styles.musclePillText, { color: theme.primary }]}>{meta?.title || mg}</Text>
                      </View>
                    );
                  })}
                </View>
                <TouchableOpacity activeOpacity={0.85} style={[styles.planButton, { backgroundColor: theme.primary }]} onPress={handleStartWorkout}>
                  <AppIcon name="play" size={14} color="#ffffff" />
                  <Text style={[styles.planButtonText, { color: '#ffffff' }]}>
                    {activeWorkout ? 'Resume workout' : isToday ? 'Start workout' : `Do ${selectedDay.dayName}'s workout now`}
                  </Text>
                </TouchableOpacity>
              </>
            )}
          </View>
        )}

        {profile.trainingLocation ? (
          <TouchableOpacity activeOpacity={0.8} onPress={() => setSetupVisible(true)} style={[styles.setupRow, { backgroundColor: theme.surface, borderColor: theme.borderSoft }]}>
            <AppIcon name={profile.trainingLocation === 'gym' ? 'dumbbell' : profile.trainingLocation === 'home' ? 'home' : 'sliders'} size={19} color={theme.primary} />
            <Text style={[styles.setupRowText, { color: theme.text }]} numberOfLines={1}>{describeSetup(profile)}</Text>
            <Text style={[styles.cardLink, { color: theme.primary }]}>Change plan ›</Text>
          </TouchableOpacity>
        ) : null}

        {/* Quick actions */}
        <View style={styles.quickRow}>
          {quickActions.map(action => (
            <TouchableOpacity key={action.label} style={styles.quickItem} activeOpacity={0.75} onPress={action.onPress}>
              <View style={[styles.quickIcon, { backgroundColor: `${action.tint}1c` }]}>
                <AppIcon name={action.icon} size={20} color={action.tint} />
              </View>
              <Text style={[styles.quickLabel, { color: theme.text }]}>{action.label}</Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Below the top of the screen: drawn a frame after Today opens. */}
        <Deferred minHeight={600}>
        {/* Training: this week vs the plan */}
        {hasPlan ? <TrainingInsightCard weeklySplit={weeklySplit} workoutHistory={workoutHistory} planStartDate={profile.planStartDate} /> : null}

        {/* Body stats live on Progress, next to the weight chart. */}

        {/* Muscle gain plan: only when gaining is the goal */}
        {profile.fitnessGoal === 'weight_gain' ? (
        <TouchableOpacity activeOpacity={0.85} onPress={() => setPlanVisible(true)} style={[card, styles.planPromo]}>
          <Text style={styles.planPromoEmoji}>💪</Text>
          <View style={{ flex: 1 }}>
            <Text style={[styles.cardTitle, { color: theme.text }]}>Muscle gain plan</Text>
            <Text style={[styles.emptySub, { color: theme.muted, textAlign: 'left', marginTop: 2 }]}>
              Your calories, protein, meals and weekly workouts, worked out for your body
            </Text>
          </View>
          <AppIcon name="chevron-right" size={14} color={theme.subtle} />
        </TouchableOpacity>
        ) : null}

        {/* Nutrition: today vs target, what to eat next, last 7 days */}
        <NutritionInsightCard onLogFood={() => openFood('photo')} />

        {/* Water: one bar segment per glass */}
        <View style={card}>
          <View style={styles.waterHead}>
            <View style={[styles.statIcon, { backgroundColor: `${WATER_COLOR}24` }]}>
              <Text style={styles.waterEmoji}>💧</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.cardTitle, { color: theme.text }]}>
                {litres(waterToday)} L
                <Text style={[styles.waterTarget, { color: theme.subtle }]}> / {litres(waterTarget)} L water</Text>
              </Text>
              <Text style={[styles.waterSub, { color: theme.muted }]}>
                {waterTarget && glassesLeft === 0 ? 'Target reached for today ✓' : `${plural(glassesLeft, 'glass', 'glasses')} to go`}
              </Text>
            </View>
            <TouchableOpacity
              style={[styles.waterButton, { backgroundColor: WATER_COLOR }]}
              activeOpacity={0.8}
              onPress={addGlass}
              accessibilityLabel="Add a glass of water"
            >
              <Text style={styles.waterButtonText}>+250 ml</Text>
            </TouchableOpacity>
          </View>
          <View style={styles.glassRow}>
            {Array.from({ length: glasses }, (_, i) => (
              <View key={i} style={[styles.glass, { backgroundColor: i < glassesFull ? WATER_COLOR : theme.surfaceAlt }]} />
            ))}
          </View>
        </View>

        {/* Exercises for the selected day */}
        {scheduledExercises.length > 0 ? (
          <>
            <View style={styles.sectionHeader}>
              <Text style={[styles.sectionTitle, { color: theme.text }]}>Exercises · {scheduledExercises.length}</Text>
              <TouchableOpacity onPress={() => navigation.navigate('MuscleExplore')} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                <Text style={[styles.cardLink, { color: theme.primary }]}>Browse all ›</Text>
              </TouchableOpacity>
            </View>
            {scheduledExercises.map(exercise => (
              <ExerciseVisualCard
                key={exercise.id}
                exercise={exercise}
                prescription={selectedDay.prescriptions?.[exercise.id]}
                onPress={() => setSelectedExercise(exercise)}
              />
            ))}
          </>
        ) : null}

        {/* Recent workouts */}
        <View style={styles.sectionHeader}>
          <Text style={[styles.sectionTitle, { color: theme.text }]}>Recent workouts</Text>
        </View>
        {recentWorkouts.length === 0 ? (
          <View style={[card, styles.emptyCard]}>
            <Text style={[styles.emptyTitle, { color: theme.text }]}>No workouts yet</Text>
            <Text style={[styles.emptySub, { color: theme.muted }]}>Finish your first session and it will show up here.</Text>
          </View>
        ) : (
          <View style={[card, styles.historyCard]}>
            {recentWorkouts.map((w, i) => (
              <View key={w.id} style={[styles.historyRow, i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: theme.border }]}>
                <View style={[styles.historyIcon, { backgroundColor: theme.primarySoft }]}>
                  <AppIcon name="dumbbell" size={16} color={theme.primary} />
                </View>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={[styles.historyTitle, { color: theme.text }]} numberOfLines={1}>{w.title}</Text>
                  <Text style={[styles.historyMeta, { color: theme.subtle }]} numberOfLines={1}>
                    {formatDayHeading(w.date)} · {w.durationMinutes} min · {plural(w.exercises.length, 'exercise')}
                  </Text>
                </View>
                <Text style={[styles.historyVolume, { color: theme.text }]}>{formatVolume(w.totalVolumeKg)}</Text>
              </View>
            ))}
          </View>
        )}
        </Deferred>
      </ScrollView>

      <VoiceWorkoutModal
        visible={voiceModalVisible}
        onClose={() => setVoiceModalVisible(false)}
        onProcessAIQuery={async query => (await sendAICoachQuery(query)).text}
        onParsedWeight={logWeight}
      />

      {/* Built the first time each is opened (then kept, so closing still animates). */}
      {opened.scanner || foodScannerVisible ? <FoodScannerModal visible={foodScannerVisible} initialTab={foodScannerTab} onClose={() => setFoodScannerVisible(false)} /> : null}
      {opened.plan || planVisible ? <MuscleGainPlanModal visible={planVisible} onClose={() => setPlanVisible(false)} /> : null}
      {opened.setup || setupVisible ? <WorkoutSetupModal visible={setupVisible} onClose={() => setSetupVisible(false)} /> : null}

      {selectedExercise ? (
        <ExerciseDetailModal visible exercise={selectedExercise} onClose={() => setSelectedExercise(null)} />
      ) : null}
    </View>
  );
};

/** Same layout as the dashboard, so nothing jumps when the saved numbers arrive. */
function TodaySkeleton() {
  const theme = useAppTheme();
  const card = [styles.card, { backgroundColor: theme.surface, borderColor: theme.borderSoft }];
  return (
    <SkeletonGroup style={[styles.container, styles.scrollContent, { backgroundColor: theme.bg }]}>
      <Skeleton height={262} radius={24} style={{ marginBottom: 14 }} />
      <Skeleton height={72} radius={20} style={{ marginBottom: 14 }} />
      <Skeleton height={168} radius={22} style={{ marginBottom: 14 }} />
      <View style={styles.quickRow}>
        {[0, 1, 2, 3].map(i => (
          <View key={i} style={styles.quickItem}>
            <Skeleton width={52} height={52} radius={18} />
            <Skeleton width={46} height={9} />
          </View>
        ))}
      </View>
      <View style={card}>
        <Skeleton width="45%" height={14} />
        <Skeleton width="60%" height={26} style={{ marginTop: 12 }} />
        <Skeleton height={10} style={{ marginTop: 10 }} />
        <View style={styles.macroRow}>
          {[0, 1, 2].map(i => (
            <Skeleton key={i} height={30} style={{ flex: 1 }} width={undefined} />
          ))}
        </View>
      </View>
      <Skeleton height={64} radius={18} />
    </SkeletonGroup>
  );
}

const styles = StyleSheet.create({
  backupBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 10,
    marginBottom: 12,
  },
  backupBannerText: { flex: 1, fontSize: 13, fontWeight: '700' },
  backupBannerAction: { fontSize: 13, fontWeight: '800' },
  container: { flex: 1 },
  scrollContent: { padding: 16, paddingBottom: 130 },
  resumeBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderRadius: 16,
    padding: 14,
    marginBottom: 14,
  },
  liveDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: '#ffffff' },
  resumeTitle: { color: '#ffffff', fontSize: 14, fontWeight: '800' },
  resumeSub: { color: '#ffffff', opacity: 0.9, fontSize: 12, marginTop: 1 },
  resumeAction: { color: '#ffffff', fontSize: 13, fontWeight: '800' },
  weekRow: { flexDirection: 'row', gap: 2, padding: 6, borderRadius: 20, borderWidth: 1, marginBottom: 14 },
  dayCell: { flex: 1, alignItems: 'center', paddingVertical: 9, borderRadius: 14 },
  dayName: { fontSize: 11, fontWeight: '700' },
  dayDate: { fontSize: 16, fontWeight: '800', marginTop: 3, fontVariant: ['tabular-nums'] },
  dayMark: { width: 5, height: 5, borderRadius: 3, marginTop: 5 },
  planCard: { borderRadius: 22, borderWidth: 1, padding: 18, overflow: 'hidden', marginBottom: 14 },
  planGlow: {
    position: 'absolute',
    width: 200,
    height: 200,
    borderRadius: 100,
    backgroundColor: '#ffffff',
    opacity: 0.07,
    top: -80,
    right: -60,
  },
  planEyebrow: { color: 'rgba(255,255,255,0.8)', fontSize: 11, fontWeight: '800', letterSpacing: 1 },
  planTitle: { color: '#ffffff', fontSize: 22, fontWeight: '900', marginTop: 4, letterSpacing: -0.4 },
  planMeta: { color: 'rgba(255,255,255,0.85)', fontSize: 13, marginTop: 6, lineHeight: 18 },
  muscleRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 12 },
  musclePill: { backgroundColor: 'rgba(255,255,255,0.18)', borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
  musclePillText: { color: '#ffffff', fontSize: 11.5, fontWeight: '700' },
  planButton: {
    marginTop: 16,
    backgroundColor: '#ffffff',
    borderRadius: 14,
    paddingVertical: 13,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  planButtonText: { fontSize: 15, fontWeight: '800' },
  statIcon: { width: 36, height: 36, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  quickRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 16 },
  quickItem: { flex: 1, alignItems: 'center', gap: 7 },
  quickIcon: { width: 52, height: 52, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  quickLabel: { fontSize: 11.5, fontWeight: '700' },
  card: { borderRadius: 18, borderWidth: 1, padding: 14, marginBottom: 12 },
  cardTitle: { fontSize: 15, fontWeight: '800' },
  cardLink: { fontSize: 13, fontWeight: '700' },
  macroRow: { flexDirection: 'row', gap: 12, marginTop: 14 },
  planPromo: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  setupPrompt: { flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 1.5, marginBottom: 12 },
  setupRow: { flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: 1, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 11, marginTop: 12, marginBottom: 14 },
  setupRowText: { flex: 1, fontSize: 13.5, fontWeight: '700' },
  planPromoEmoji: { fontSize: 28 },
  waterHead: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  waterEmoji: { fontSize: 16 },
  waterTarget: { fontWeight: '600', fontSize: 13 },
  waterSub: { fontSize: 12, marginTop: 2 },
  glassRow: { flexDirection: 'row', gap: 4, marginTop: 14 },
  glass: { flex: 1, height: 8, borderRadius: 4 },
  waterButton: { borderRadius: 12, paddingHorizontal: 12, paddingVertical: 9 },
  waterButtonText: { color: '#ffffff', fontSize: 12.5, fontWeight: '800' },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 8,
    marginBottom: 10,
  },
  sectionTitle: { fontSize: 16, fontWeight: '800' },
  emptyCard: { alignItems: 'center', paddingVertical: 20 },
  emptyTitle: { fontSize: 14, fontWeight: '800' },
  emptySub: { fontSize: 12.5, marginTop: 4, textAlign: 'center' },
  historyCard: { paddingVertical: 2 },
  historyRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 },
  historyIcon: { width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  historyTitle: { fontSize: 14, fontWeight: '800' },
  historyMeta: { fontSize: 12, marginTop: 2 },
  historyVolume: { fontSize: 13, fontWeight: '800' },
});
