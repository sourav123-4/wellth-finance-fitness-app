import React, { ReactNode, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from './AppText';
import { TouchableOpacity } from './Touchable';
import { useAppTheme } from '../theme/appTheme';
import { LedgerSummary, monthSummary } from '../utils/ledger';
import { localMonthISO } from '../utils/date';
import { formatMoney } from '../utils/money';
import { AppIcon } from './AppIcon';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const BAR_AREA = 96;

/** ₹850, ₹1.2k, ₹1.5L: short enough to sit above a bar. */
function compact(amount: number, currency: string) {
  const a = Math.round(amount);
  if (a >= 100000) return `${currency}${(a / 100000).toFixed(a % 100000 === 0 ? 0 : 1)}L`;
  if (a >= 1000) return `${currency}${(a / 1000).toFixed(a % 1000 === 0 ? 0 : 1)}k`;
  return `${currency}${a}`;
}

/** "2026-12" shifted by n months. */
function shiftKey(key: string, n: number) {
  const [y, m] = key.split('-').map(Number);
  return localMonthISO(new Date(y, m - 1 + n, 1));
}

export type TrendMonth = { key: string; label: string; spent: number };

/**
 * Spending for the six months ending at `endMonth`, oldest first. "Spent" is expenses plus EMIs,
 * the same as the Spent figure at the top of Home, so the two always agree.
 */
export function sixMonthSpending(ledger: LedgerSummary, endMonth: string): TrendMonth[] {
  return Array.from({ length: 6 }, (_, i) => {
    const key = shiftKey(endMonth, i - 5);
    const t = monthSummary(ledger, key).totals;
    return { key, label: MONTHS[Number(key.slice(5, 7)) - 1], spent: (t.expense || 0) + (t.emi || 0) };
  });
}

/** Six bars, one per month; tap one to open that month. */
export const SixMonthTrend = React.memo(function SixMonthTrend({
  ledger,
  month,
  currency,
  onSelectMonth,
  daysOpen = false,
  onToggleDays,
  children,
}: {
  ledger: LedgerSummary;
  month: string;
  currency: string;
  onSelectMonth?: (monthYear: string) => void;
  /** Whether the day-by-day view for `month` (passed as children) is shown under the bars. */
  daysOpen?: boolean;
  onToggleDays?: () => void;
  children?: ReactNode;
}) {
  const theme = useAppTheme();
  const thisMonth = localMonthISO();
  const months = useMemo(() => sixMonthSpending(ledger, month), [ledger, month]);
  const max = Math.max(...months.map(m => m.spent), 0);
  const current = months[months.length - 1];
  // The average leaves out the chosen month (it may still be going on) and months with nothing logged.
  const earlier = months.slice(0, -1).filter(m => m.spent > 0);
  const avg = earlier.length ? earlier.reduce((s, m) => s + m.spent, 0) / earlier.length : 0;
  const inProgress = current.key === thisMonth;

  let note = 'Log a few months of spending to compare them here.';
  if (avg > 0) {
    const diff = Math.round(((current.spent - avg) / avg) * 100);
    // With one earlier month, name it; with more, compare against their average.
    const single = earlier.length === 1;
    const avgShort = single ? `${earlier[0].label}: ${formatMoney(avg, currency)}` : `${earlier.length}-month average ${formatMoney(avg, currency)}`;
    const avgLong = single ? `${earlier[0].label} (${formatMoney(avg, currency)})` : `your ${earlier.length}-month average (${formatMoney(avg, currency)})`;
    if (inProgress) note = `${formatMoney(current.spent, currency)} so far this month · ${avgShort}`;
    else if (Math.abs(diff) < 5) note = `About the same as ${avgLong}`;
    else note = `${Math.abs(diff)}% ${diff > 0 ? 'more' : 'less'} than ${avgLong}`;
  }

  return (
    <View style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.borderSoft }]}>
      <View style={styles.head}>
        <View style={[styles.headIcon, { backgroundColor: theme.primarySoft }]}>
          <AppIcon name="reports" size={17} color={theme.primary} />
        </View>
        <View style={styles.headText}>
          <Text style={[styles.title, { color: theme.text }]}>Last 6 months</Text>
          <Text style={[styles.sub, { color: theme.muted }]} numberOfLines={2}>
            {note}
          </Text>
        </View>
      </View>

      <View style={styles.bars}>
        {months.map(m => {
          const selected = m.key === month;
          const h = max > 0 ? Math.max(m.spent > 0 ? 6 : 2, (m.spent / max) * BAR_AREA) : 2;
          return (
            <TouchableOpacity
              key={m.key}
              style={styles.col}
              activeOpacity={0.7}
              disabled={!onSelectMonth || selected}
              onPress={() => onSelectMonth?.(m.key)}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              accessibilityLabel={`${m.label}: ${formatMoney(m.spent, currency)} spent${selected ? ', shown now' : ''}`}
            >
              <Text style={[styles.amount, { color: selected ? theme.text : theme.subtle }]} numberOfLines={1}>
                {m.spent > 0 ? compact(m.spent, currency) : ''}
              </Text>
              <View style={styles.barArea}>
                <View
                  style={[
                    styles.bar,
                    { height: h, backgroundColor: selected ? theme.primary : m.spent > 0 ? `${theme.primary}40` : theme.surfaceAlt },
                  ]}
                />
              </View>
              <Text style={[styles.month, { color: selected ? theme.primary : theme.muted, fontWeight: selected ? '800' : '600' }]}>
                {m.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {onToggleDays ? (
        <>
          <TouchableOpacity
            style={[styles.daysToggle, { borderTopColor: theme.borderSoft }]}
            onPress={onToggleDays}
            activeOpacity={0.7}
            accessibilityRole="button"
            accessibilityState={{ expanded: daysOpen }}
          >
            <AppIcon name="calendar" size={15} color={theme.primary} />
            <Text style={[styles.daysToggleText, { color: theme.primary }]}>
              {daysOpen ? 'Hide day by day' : `See ${current.label} day by day`}
            </Text>
            <AppIcon name={daysOpen ? 'chevron-up' : 'chevron-down'} size={16} color={theme.primary} />
          </TouchableOpacity>
          {daysOpen ? <View style={styles.days}>{children}</View> : null}
        </>
      ) : null}
    </View>
  );
});

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: 20, padding: 16, marginBottom: 16 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 14 },
  headIcon: { width: 36, height: 36, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  headText: { flex: 1, minWidth: 0 },
  title: { fontSize: 16, fontWeight: '800' },
  sub: { fontSize: 12, marginTop: 2 },
  bars: { flexDirection: 'row', alignItems: 'flex-end', gap: 8 },
  col: { flex: 1, alignItems: 'center' },
  amount: { fontSize: 10.5, fontWeight: '700', marginBottom: 4, fontVariant: ['tabular-nums'] },
  barArea: { height: BAR_AREA, width: '100%', justifyContent: 'flex-end', alignItems: 'center' },
  bar: { width: '70%', maxWidth: 30, borderRadius: 8 },
  month: { fontSize: 11.5, marginTop: 6 },
  daysToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: 14,
    paddingTop: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  daysToggleText: { fontSize: 13.5, fontWeight: '700' },
  days: { marginTop: 12 },
});
