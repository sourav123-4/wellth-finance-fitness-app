import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from './AppText';
import { useAppTheme } from '../theme/appTheme';
import { useFitnessApp } from '../navigation/FitnessAppContext';
import { useTodayISO } from '../hooks/useTodayISO';
import { ProgressRing } from './ProgressRing';
import { HeroGlow } from './HeroGlow';
import { waterOn } from '../utils/water';
import { groupIN } from '../utils/fastFormat';
import { RING_COLORS } from '../theme/fitnessColors';


const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const RING = 128;
const STROKE = 12;
const GAP = 3;

/** Litres with up to two decimals and no trailing zeros: 2750 → "2.75", 3000 → "3". */
export const litres = (ml: number) => (ml / 1000).toFixed(2).replace(/\.?0+$/, '');
/** Share of the target reached; over 1 when the target is passed (the ring itself stops at full). */
const share = (value: number, target: number) => (target > 0 ? value / target : 0);

/**
 * TitanFit's day at a glance: calories, protein and water as rings, today's workout, and the
 * week's streak, sessions and volume underneath.
 */
export function FitnessTodayHero({ stats }: { stats: { label: string; value: string }[] }) {
  const theme = useAppTheme();
  const todayISO = useTodayISO();
  const { profile, weeklySplit, routines, workoutHistory, activeWorkout, totalConsumedCalories, totalConsumedProtein } = useFitnessApp();

  const [y, m, d] = todayISO.split('-').map(Number);
  const weekday = new Date(y, m - 1, d).getDay();
  const todaySplit = weeklySplit.find(s => s.dayIndex === weekday);
  // A routine planned for today counts as training too, not only the weekly plan.
  const routineToday = routines.find(r => r.days.includes(weekday) && r.exerciseIds.length > 0);
  const trainedToday = profile.lastWorkoutDate === todayISO || workoutHistory.some(w => w.date === todayISO && w.isCompleted);
  const workout = activeWorkout
    ? { text: 'Workout in progress', live: true }
    : trainedToday
      ? { text: 'Workout done ✓', live: false }
      : todaySplit && !todaySplit.isRestDay && todaySplit.exerciseIds.length
        ? { text: `${todaySplit.splitTitle} today`, live: false }
        : routineToday
          ? { text: `${routineToday.name} today`, live: false }
          : { text: 'Rest day', live: false };

  const kcal = Math.round(totalConsumedCalories);
  const protein = Math.round(totalConsumedProtein);
  const water = waterOn(profile, todayISO);
  const metrics = [
    { key: 'kcal', label: 'Calories', value: groupIN(kcal), target: profile.targetCalories ? `${groupIN(profile.targetCalories)} kcal` : '— kcal', pct: share(kcal, profile.targetCalories), color: RING_COLORS.kcal },
    { key: 'protein', label: 'Protein', value: `${protein}`, target: profile.targetProteinGrams ? `${profile.targetProteinGrams} g` : '— g', pct: share(protein, profile.targetProteinGrams), color: RING_COLORS.protein },
    { key: 'water', label: 'Water', value: litres(water), target: `${litres(profile.dailyWaterTargetMl || 0)} L`, pct: share(water, profile.dailyWaterTargetMl), color: RING_COLORS.water },
  ];

  const summary = `Today: ${metrics.map(x => `${x.label} ${x.value} of ${x.target}`).join(', ')}. ${workout.text}. ${stats.map(s => `${s.label} ${s.value}`).join(', ')}.`;

  return (
    <View style={[styles.card, { backgroundColor: theme.hero, borderColor: theme.heroBorder }]} accessible accessibilityLabel={summary}>
      <HeroGlow accent={RING_COLORS.kcal} />

      <View style={styles.headRow}>
        <View style={styles.headText}>
          <Text style={styles.eyebrow}>TODAY</Text>
          <Text style={styles.date} numberOfLines={1}>
            {WEEKDAYS[weekday]}, {d} {MONTHS[m - 1]}
          </Text>
        </View>
        {profile.onboarded ? (
          <View style={styles.chip}>
            {workout.live ? <View style={styles.liveDot} /> : null}
            <Text style={styles.chipText} numberOfLines={1}>{workout.text}</Text>
          </View>
        ) : null}
      </View>

      {profile.onboarded ? (
        <View style={styles.body}>
          <View style={styles.rings}>
            {metrics.map((x, i) => {
              const size = RING - i * 2 * (STROKE + GAP);
              return (
                <View key={x.key} style={[styles.ringLayer, { width: size, height: size, top: i * (STROKE + GAP), left: i * (STROKE + GAP) }]}>
                  <ProgressRing size={size} stroke={STROKE} progress={Math.min(1, x.pct)} color={x.color} track={`${x.color}33`} />
                </View>
              );
            })}
          </View>
          <View style={styles.legend}>
            {metrics.map(x => (
              <View key={x.key}>
                <View style={styles.legendHead}>
                  <View style={[styles.legendDot, { backgroundColor: x.color }]} />
                  <Text style={styles.legendLabel}>{x.label}</Text>
                  <Text style={styles.legendPct}>{Math.round(x.pct * 100)}%</Text>
                </View>
                <Text style={styles.legendValue} numberOfLines={1}>
                  {x.value}
                  <Text style={styles.legendTarget}> / {x.target}</Text>
                </Text>
              </View>
            ))}
          </View>
        </View>
      ) : (
        <Text style={styles.setupText}>Set up your workout and food plan to see your day here.</Text>
      )}

      <View style={styles.statsRow}>
        {stats.map((s, i) => (
          <React.Fragment key={s.label}>
            {i > 0 ? <View style={styles.statDivider} /> : null}
            <View style={styles.stat}>
              <Text style={styles.statValue} numberOfLines={1}>{s.value}</Text>
              <Text style={styles.statLabel} numberOfLines={1}>{s.label}</Text>
            </View>
          </React.Fragment>
        ))}
      </View>
    </View>
  );
}

const WHITE_SOFT = 'rgba(255,255,255,0.68)';
const HAIRLINE = 'rgba(255,255,255,0.14)';

const styles = StyleSheet.create({
  card: { borderRadius: 24, borderWidth: 1, padding: 18, marginBottom: 14, overflow: 'hidden' },
  headRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  headText: { flex: 1, minWidth: 0 },
  eyebrow: { color: WHITE_SOFT, fontSize: 11, fontWeight: '800', letterSpacing: 1.2 },
  date: { color: '#ffffff', fontSize: 19, fontWeight: '800', marginTop: 2, letterSpacing: -0.3 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    maxWidth: '52%',
    backgroundColor: 'rgba(255,255,255,0.14)',
    borderRadius: 999,
    paddingHorizontal: 11,
    paddingVertical: 6,
  },
  liveDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: '#3DD9B8' },
  chipText: { color: '#ffffff', fontSize: 12, fontWeight: '700', flexShrink: 1 },
  body: { flexDirection: 'row', alignItems: 'center', marginTop: 18, gap: 20 },
  rings: { width: RING, height: RING },
  ringLayer: { position: 'absolute' },
  legend: { flex: 1, minWidth: 0, gap: 12 },
  legendHead: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  legendDot: { width: 8, height: 8, borderRadius: 4 },
  legendLabel: { color: WHITE_SOFT, fontSize: 12, fontWeight: '700', flex: 1 },
  legendPct: { color: WHITE_SOFT, fontSize: 11.5, fontWeight: '700', fontVariant: ['tabular-nums'] },
  legendValue: { color: '#ffffff', fontSize: 17, fontWeight: '800', marginTop: 2, fontVariant: ['tabular-nums'] },
  legendTarget: { color: WHITE_SOFT, fontSize: 12, fontWeight: '600' },
  setupText: { color: WHITE_SOFT, fontSize: 13, lineHeight: 19, marginTop: 10 },
  statsRow: { flexDirection: 'row', marginTop: 18, paddingTop: 14, borderTopWidth: 1, borderTopColor: HAIRLINE },
  statDivider: { width: 1, backgroundColor: HAIRLINE },
  stat: { flex: 1, alignItems: 'center', paddingHorizontal: 4 },
  statValue: { color: '#ffffff', fontSize: 17, fontWeight: '800', fontVariant: ['tabular-nums'] },
  statLabel: { color: WHITE_SOFT, fontSize: 11.5, fontWeight: '600', marginTop: 2 },
});
