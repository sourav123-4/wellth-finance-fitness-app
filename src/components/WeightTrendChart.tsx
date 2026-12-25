import React from 'react';
import {
  StyleSheet,
  View,
} from 'react-native';
import { Text } from './AppText';
import { WeightEntry, WeightGoal } from '../types/fitness';
import { useAppTheme } from '../theme/appTheme';
import { monthDay } from '../utils/fastFormat';

interface WeightTrendChartProps {
  entries: WeightEntry[];
  startWeight: number;
  targetWeight: number;
  currentWeight: number;
  unit?: 'kg' | 'lbs';
  goal?: WeightGoal;
}


export const WeightTrendChart: React.FC<WeightTrendChartProps> = ({
  entries,
  startWeight,
  targetWeight,
  currentWeight,
  unit = 'kg',
  goal = 'weight_loss',
}) => {
  const theme = useAppTheme();

  // Sort entries chronologically
  const sorted = [...entries].sort(
    (a, b) => new Date(a.date).getTime() - new Date(b.date).getTime()
  );

  const displayEntries = sorted.length > 7 ? sorted.slice(-7) : sorted;

  const weights = displayEntries.map((e) => e.weightKg);
  const minW = Math.min(...weights, targetWeight, startWeight, currentWeight) - 1.5;
  const maxW = Math.max(...weights, targetWeight, startWeight, currentWeight) + 1.5;
  const range = maxW - minW > 0 ? maxW - minW : 1;


  // Progress counts only movement towards the target: losing weight on a bulk is 0%, not 100%.
  const totalChangeNeeded = targetWeight - startWeight;
  const changeAchieved = currentWeight - startWeight;
  const progressPercent =
    totalChangeNeeded !== 0
      ? Math.max(0, Math.min(100, Math.round((changeAchieved / totalChangeNeeded) * 100)))
      : currentWeight === targetWeight
        ? 100
        : 0;

  const delta = currentWeight - startWeight;
  const deltaFormatted = `${delta > 0 ? '+' : ''}${delta.toFixed(1)} ${unit}`;

  return (
    <View style={[styles.container, { backgroundColor: theme.surface, borderColor: theme.borderSoft }]}>
      {/* Header with Stats */}
      <View style={styles.header}>
        <View>
          <Text style={[styles.title, { color: theme.text }]}>Weight progress</Text>
          <Text style={[styles.subtitle, { color: theme.muted }]}>
            {goal === 'weight_loss' ? 'Losing fat' : goal === 'weight_gain' ? 'Gaining weight & muscle' : goal === 'muscle_gain' ? 'Building lean muscle' : 'Holding steady'}
          </Text>
        </View>

        <View style={styles.deltaBox}>
          <Text
            style={[
              styles.deltaText,
              {
                color:
                  goal === 'weight_loss'
                    ? delta <= 0
                      ? theme.success
                      : theme.danger
                    : delta >= 0
                    ? theme.success
                    : theme.danger,
              },
            ]}
          >
            {deltaFormatted}
          </Text>
          <Text style={[styles.deltaLabel, { color: theme.subtle }]}>since start</Text>
        </View>
      </View>

      {/* Goal Progress Bar */}
      <View style={styles.progressSection}>
        <View style={styles.progressLabels}>
          <Text style={[styles.progressVal, { color: theme.muted }]}>
            Start: {startWeight} {unit}
          </Text>
          <Text style={[styles.progressVal, { color: theme.text, fontWeight: '800' }]}>
            Current: {currentWeight} {unit}
          </Text>
          <Text style={[styles.progressVal, { color: theme.primary, fontWeight: '700' }]}>
            Target: {targetWeight} {unit}
          </Text>
        </View>

        <View style={[styles.progressBarTrack, { backgroundColor: theme.surfaceAlt }]}>
          <View
            style={[
              styles.progressBarFill,
              {
                width: `${progressPercent}%`,
                backgroundColor: theme.primary,
              },
            ]}
          />
        </View>
        <Text style={[styles.progressPercentText, { color: theme.primary }]}>
          {progressPercent}% of the way to your target
        </Text>
      </View>

      {/* Chart Bars Visualizer */}
      <View style={[styles.chartBox, { backgroundColor: theme.bg }]}>
        {/* One reading is a single lonely bar, not a trend: explain instead until there are two. */}
        {displayEntries.length < 2 ? (
          <View style={styles.emptyBox}>
            <Text style={[styles.emptyTitle, { color: theme.text }]}>
              {displayEntries.length === 0 ? 'No weigh-ins yet' : `First weigh-in: ${displayEntries[0].weightKg} ${unit} on ${monthDay(displayEntries[0].date)}`}
            </Text>
            <Text style={[styles.emptyText, { color: theme.muted }]}>
              {displayEntries.length === 0
                ? 'Tap "Log Weight" to start your trend.'
                : 'Log your weight again on another day and your trend shows here.'}{' '}
              Weigh in at the same time each morning for the most accurate line.
            </Text>
          </View>
        ) : (
          <View style={[styles.targetLine, { top: `${((maxW - targetWeight) / range) * 100}%`, borderColor: theme.success }]}>
            <Text style={[styles.targetTag, { color: theme.success, backgroundColor: theme.bg }]}>Target {targetWeight}</Text>
          </View>
        )}

        <View style={styles.barsRow}>
          {displayEntries.length < 2 ? null : displayEntries.map((entry, idx) => {
            const hPercent = ((entry.weightKg - minW) / range) * 100;
            const isLatest = idx === displayEntries.length - 1;
            const dateStr = monthDay(entry.date);

            return (
              <View key={entry.id || idx} style={styles.barCol}>
                <View style={styles.barTrack}>
                  <Text style={[styles.barValText, { color: isLatest ? theme.primary : theme.muted }]}>
                    {entry.weightKg}
                  </Text>
                  <View
                    style={[
                      styles.barFill,
                      {
                        height: `${Math.max(12, hPercent)}%`,
                        backgroundColor: isLatest ? theme.primary : theme.surfaceAlt,
                        borderColor: isLatest ? theme.primary : theme.borderSoft,
                      },
                    ]}
                  />
                </View>

                <Text style={[styles.barDateText, { color: theme.subtle }]}>{dateStr}</Text>
              </View>
            );
          })}
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 16,
    marginVertical: 10,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 14,
  },
  title: {
    fontSize: 16,
    fontWeight: '800',
    letterSpacing: 0.3,
  },
  subtitle: {
    fontSize: 12,
    marginTop: 2,
  },
  deltaBox: {
    alignItems: 'flex-end',
  },
  deltaText: {
    fontSize: 16,
    fontWeight: '900',
  },
  deltaLabel: {
    fontSize: 10,
    marginTop: 1,
  },
  progressSection: {
    marginBottom: 14,
  },
  progressLabels: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  progressVal: {
    fontSize: 11,
  },
  progressBarTrack: {
    height: 8,
    borderRadius: 4,
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
    borderRadius: 4,
  },
  progressPercentText: {
    fontSize: 11,
    fontWeight: '700',
    textAlign: 'right',
    marginTop: 4,
  },
  chartBox: {
    height: 150,
    borderRadius: 14,
    padding: 10,
    justifyContent: 'flex-end',
    position: 'relative',
  },
  emptyBox: {
    position: 'absolute', top: 0, left: 0, right: 0, bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  emptyTitle: {
    textAlign: 'center',
    fontSize: 14,
    fontWeight: '800',
    marginBottom: 4,
  },
  emptyText: {
    fontSize: 12,
    lineHeight: 17,
    textAlign: 'center',
  },
  targetLine: {
    position: 'absolute',
    left: 8,
    right: 8,
    borderTopWidth: 1,
    borderStyle: 'dashed',
    zIndex: 1,
  },
  barsRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-around',
    height: '100%',
    zIndex: 2,
  },
  barCol: {
    alignItems: 'center',
    height: '100%',
    justifyContent: 'flex-end',
    flex: 1,
  },
  barValText: {
    fontSize: 10,
    fontWeight: '700',
    marginBottom: 4,
  },
  targetTag: {
    position: 'absolute',
    right: 0,
    top: -8,
    fontSize: 9,
    fontWeight: '800',
    paddingHorizontal: 4,
  },
  barTrack: {
    width: 40,
    height: 90,
    justifyContent: 'flex-end',
    alignItems: 'center',
  },
  barFill: {
    width: 14,
    borderRadius: 6,
    borderWidth: 1,
  },
  barDateText: {
    fontSize: 9,
    marginTop: 4,
  },
});
