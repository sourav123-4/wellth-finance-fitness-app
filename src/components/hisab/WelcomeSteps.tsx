import React, { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Text } from '../AppText';
import { TouchableOpacity } from '../Touchable';
import { AppIcon, IconName } from '../AppIcon';
import { useAppTheme } from '../../theme/appTheme';
import { haptic } from '../../utils/haptics';

const DISMISSED_KEY = 'wellth.welcomeSteps.dismissed';
const TRIED_VOICE_KEY = 'wellth.welcomeSteps.triedVoice';
/** Someone with this many entries already knows the app: no welcome card for them. */
export const WELCOME_MAX_ENTRIES = 3;

export type WelcomeStep = { id: string; title: string; hint: string; icon: IconName; done: boolean; onPress: () => void };

/** Should the card show? Only for new people, until they finish the steps or close it. */
export function showWelcome(entryCount: number, allDone: boolean, dismissed: boolean) {
  return !dismissed && !allDone && entryCount < WELCOME_MAX_ENTRIES;
}

/**
 * Three first steps for someone new to Daily Hisab: set a budget, add an entry, try voice.
 * Each ticks itself off when done; the card goes away once all three are done or it is closed.
 */
export function WelcomeSteps({
  entryCount,
  hasBudget,
  onSetBudget,
  onAddEntry,
  onTryVoice,
}: {
  entryCount: number;
  hasBudget: boolean;
  onSetBudget: () => void;
  onAddEntry: () => void;
  onTryVoice: () => void;
}) {
  const theme = useAppTheme();
  // Nothing shows until the saved choices are read, so the card never flashes for someone who closed it.
  const [loaded, setLoaded] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const [triedVoice, setTriedVoice] = useState(false);

  useEffect(() => {
    let alive = true;
    AsyncStorage.multiGet([DISMISSED_KEY, TRIED_VOICE_KEY])
      .then(pairs => {
        if (!alive) return;
        setDismissed(pairs[0][1] === '1');
        setTriedVoice(pairs[1][1] === '1');
      })
      .catch(() => undefined)
      .finally(() => alive && setLoaded(true));
    return () => {
      alive = false;
    };
  }, []);

  const steps: WelcomeStep[] = [
    { id: 'budget', title: 'Set a monthly budget', hint: 'See how much is left each day', icon: 'budgets', done: hasBudget, onPress: onSetBudget },
    { id: 'entry', title: 'Add your first entry', hint: 'Or type "350 groceries" in Quick add', icon: 'plus', done: entryCount > 0, onPress: onAddEntry },
    {
      id: 'voice',
      title: 'Try voice',
      hint: 'Tap the mic and say "200 lunch"',
      icon: 'voice',
      done: triedVoice,
      onPress: () => {
        setTriedVoice(true);
        AsyncStorage.setItem(TRIED_VOICE_KEY, '1').catch(() => undefined);
        onTryVoice();
      },
    },
  ];
  const doneCount = steps.filter(s => s.done).length;

  if (!loaded || !showWelcome(entryCount, doneCount === steps.length, dismissed)) return null;

  const close = () => {
    haptic.select();
    setDismissed(true);
    AsyncStorage.setItem(DISMISSED_KEY, '1').catch(() => undefined);
  };

  return (
    <View style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.primary }]}>
      <View style={styles.head}>
        <View style={{ flex: 1 }}>
          <Text style={[styles.title, { color: theme.text }]}>Get started</Text>
          <Text style={[styles.sub, { color: theme.muted }]}>
            {doneCount} of {steps.length} done
          </Text>
        </View>
        <TouchableOpacity onPress={close} hitSlop={10} accessibilityRole="button" accessibilityLabel="Hide get started">
          <AppIcon name="close" size={18} color={theme.muted} />
        </TouchableOpacity>
      </View>
      <View style={[styles.track, { backgroundColor: theme.surfaceAlt }]}>
        <View style={[styles.fill, { width: `${(doneCount / steps.length) * 100}%`, backgroundColor: theme.primary }]} />
      </View>
      {steps.map(step => (
        <TouchableOpacity
          key={step.id}
          style={[styles.row, { borderTopColor: theme.borderSoft }]}
          onPress={step.onPress}
          disabled={step.done}
          activeOpacity={0.75}
          accessibilityRole="button"
          accessibilityState={{ disabled: step.done, checked: step.done }}
          accessibilityLabel={`${step.title}${step.done ? ', done' : ''}`}
        >
          <View style={[styles.icon, { backgroundColor: step.done ? theme.success : theme.primarySoft }]}>
            <AppIcon name={step.done ? 'check' : step.icon} size={16} color={step.done ? '#ffffff' : theme.primary} />
          </View>
          <View style={styles.rowText}>
            <Text style={[styles.rowTitle, { color: step.done ? theme.muted : theme.text, textDecorationLine: step.done ? 'line-through' : 'none' }]}>
              {step.title}
            </Text>
            {step.done ? null : <Text style={[styles.rowHint, { color: theme.muted }]}>{step.hint}</Text>}
          </View>
          {step.done ? null : <AppIcon name="chevron-right" size={16} color={theme.muted} />}
        </TouchableOpacity>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1.5, borderRadius: 20, paddingHorizontal: 16, paddingTop: 14, paddingBottom: 4 },
  head: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  title: { fontSize: 16, fontWeight: '800' },
  sub: { fontSize: 12, marginTop: 2 },
  track: { height: 6, borderRadius: 3, marginTop: 10, marginBottom: 6, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 3 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 11, borderTopWidth: StyleSheet.hairlineWidth },
  icon: { width: 32, height: 32, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  rowText: { flex: 1, minWidth: 0 },
  rowTitle: { fontSize: 14, fontWeight: '700' },
  rowHint: { fontSize: 12, marginTop: 1 },
});
