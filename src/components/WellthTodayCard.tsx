import React from 'react';
import { StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import { Text } from './AppText';
import { useHisabSelector } from '../navigation/HisabAppContext';
import { useAppTheme } from '../theme/appTheme';
import { useTodayISO } from '../hooks/useTodayISO';
import { formatMoney } from '../utils/money';
import { plural } from '../utils/fastFormat';
import { formatWeekdayDate, shiftDateISO } from '../utils/date';
import { AppIcon } from './AppIcon';

const isOutflow = (type: string) => type === 'expense' || type === 'emi';

/**
 * Daily Hisab's today card on Home: what went out today and, against the monthly budget, how much
 * can still go out each day for the rest of the month (the last 7 days when no budget is set).
 * TitanFit has FitnessTodayHero.
 */
export function WellthTodayCard({ style }: { style?: StyleProp<ViewStyle> }) {
  const theme = useAppTheme();
  const todayISO = useTodayISO();
  const currency = useHisabSelector(app => app.state.currency);
  // Selectors return numbers, so this card re-renders only when the totals change.
  const spentToday = useHisabSelector(app =>
    app.state.transactions.reduce(
      (sum, t) => (t.date === todayISO && isOutflow(t.type) ? sum + (Number(t.amount) || 0) : sum),
      0,
    ),
  );
  const entriesToday = useHisabSelector(app => app.state.transactions.filter(t => t.date === todayISO).length);
  // Budgets cover everyday spends (not EMIs), the same as the budget bar above and Settings.
  const monthExpense = useHisabSelector(app => {
    const month = todayISO.slice(0, 7);
    return app.state.transactions.reduce(
      (sum, t) => ((t.date || '').startsWith(month) && t.type === 'expense' ? sum + (Number(t.amount) || 0) : sum),
      0,
    );
  });
  const budget = useHisabSelector(app =>
    Object.values(app.state.budgets || {}).reduce((sum, value) => sum + (Number(value) || 0), 0),
  );
  const weekSpent = useHisabSelector(app => {
    const from = shiftDateISO(todayISO, -6);
    return app.state.transactions.reduce((sum, t) => {
      const date = t.date || '';
      return date >= from && date <= todayISO && isOutflow(t.type) ? sum + (Number(t.amount) || 0) : sum;
    }, 0);
  });

  const [year, month, day] = todayISO.split('-').map(Number);
  const daysLeft = new Date(year, month, 0).getDate() - day + 1;
  const left = budget - monthExpense;

  let side: { label: string; value: string; sub: string; tone?: string };
  if (budget > 0 && left >= 0) {
    side = {
      label: 'Left per day',
      value: formatMoney(Math.floor(left / daysLeft), currency),
      sub: daysLeft === 1 ? 'for today' : `for ${plural(daysLeft, 'day')}`,
    };
  } else if (budget > 0) {
    side = {
      label: 'Left per day',
      value: formatMoney(0, currency),
      sub: `over budget by ${formatMoney(-left, currency)}`,
      tone: theme.danger,
    };
  } else {
    side = {
      label: 'Last 7 days',
      value: formatMoney(weekSpent, currency),
      sub: weekSpent > 0 ? `about ${formatMoney(Math.round(weekSpent / 7), currency)} a day` : 'nothing spent',
    };
  }

  return (
    <View style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.borderSoft }, style]}>
      <View style={styles.header}>
        <View style={[styles.iconTile, { backgroundColor: theme.primarySoft }]}>
          <AppIcon name="calendar" size={15} color={theme.primary} />
        </View>
        <Text style={[styles.title, { color: theme.text }]}>Today</Text>
        <Text style={[styles.date, { color: theme.subtle }]}>{formatWeekdayDate(todayISO)}</Text>
      </View>
      <View style={styles.row}>
        <View style={styles.col}>
          <Text style={[styles.label, { color: theme.subtle }]}>Spent today</Text>
          <Text style={[styles.value, { color: theme.text }]} numberOfLines={1} adjustsFontSizeToFit>
            {formatMoney(spentToday, currency)}
          </Text>
          <Text style={[styles.sub, { color: theme.muted }]} numberOfLines={1}>
            {entriesToday ? plural(entriesToday, 'entry', 'entries') : 'No entries yet'}
          </Text>
        </View>
        <View style={[styles.divider, { backgroundColor: theme.borderSoft }]} />
        <View style={styles.col}>
          <Text style={[styles.label, { color: theme.subtle }]}>{side.label}</Text>
          <Text style={[styles.value, { color: side.tone || theme.text }]} numberOfLines={1} adjustsFontSizeToFit>
            {side.value}
          </Text>
          <Text style={[styles.sub, { color: side.tone || theme.muted }]} numberOfLines={1}>
            {side.sub}
          </Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderWidth: 1,
    borderRadius: 20,
    paddingVertical: 14,
    paddingHorizontal: 16,
    marginBottom: 12,
  },
  header: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  iconTile: { width: 30, height: 30, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  title: { flex: 1, fontSize: 15, fontWeight: '800', letterSpacing: -0.2 },
  date: { fontSize: 12, fontWeight: '600' },
  row: { flexDirection: 'row', marginTop: 14 },
  col: { flex: 1, minWidth: 0 },
  divider: { width: 1, marginHorizontal: 14 },
  label: { fontSize: 12, fontWeight: '600' },
  value: { fontSize: 21, fontWeight: '800', marginTop: 3, fontVariant: ['tabular-nums'] },
  sub: { fontSize: 12, marginTop: 2 },
});
