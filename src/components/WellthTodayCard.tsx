import React from 'react';
import { StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { useHisabSelector } from '../navigation/HisabAppContext';
import { useAppTheme } from '../theme/appTheme';
import { useTodayISO } from '../hooks/useTodayISO';
import { formatMoney } from '../utils/money';
import { plural } from '../utils/fastFormat';

/** Daily Hisab's money today at a glance: spent today and this month. (TitanFit has FitnessTodayHero.) */
export function WellthTodayCard({ style }: { style?: StyleProp<ViewStyle> }) {
  const theme = useAppTheme();
  const todayISO = useTodayISO();
  const currency = useHisabSelector(app => app.state.currency);
  // Selectors return numbers, so this card re-renders only when the totals change.
  const spentToday = useHisabSelector(app =>
    app.state.transactions.reduce(
      (sum, t) => (t.date === todayISO && (t.type === 'expense' || t.type === 'emi') ? sum + (Number(t.amount) || 0) : sum),
      0,
    ),
  );
  const spentMonth = useHisabSelector(app => {
    const month = todayISO.slice(0, 7);
    return app.state.transactions.reduce(
      (sum, t) => ((t.date || '').startsWith(month) && (t.type === 'expense' || t.type === 'emi') ? sum + (Number(t.amount) || 0) : sum),
      0,
    );
  });
  const entriesToday = useHisabSelector(app => app.state.transactions.filter(t => t.date === todayISO).length);
  return (
    <View style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.borderSoft }, style]}>
      <Text style={[styles.label, { color: theme.subtle }]}>💰 MONEY TODAY</Text>
      <View style={styles.row}>
        <View style={styles.col}>
          <Text style={[styles.value, { color: theme.text }]} numberOfLines={1} adjustsFontSizeToFit>
            {formatMoney(spentToday, currency)}
          </Text>
          <Text style={[styles.sub, { color: theme.muted }]}>spent today · {plural(entriesToday, 'entry', 'entries')}</Text>
        </View>
        <View style={[styles.divider, { backgroundColor: theme.borderSoft }]} />
        <View style={styles.col}>
          <Text style={[styles.value, { color: theme.text }]} numberOfLines={1} adjustsFontSizeToFit>
            {formatMoney(spentMonth, currency)}
          </Text>
          <Text style={[styles.sub, { color: theme.muted }]}>spent this month</Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderWidth: 1,
    borderRadius: 16,
    paddingVertical: 14,
    paddingHorizontal: 16,
    marginBottom: 12,
  },
  row: { flexDirection: 'row', marginTop: 8 },
  col: { flex: 1, minWidth: 0 },
  divider: { width: 1, marginHorizontal: 14 },
  label: { fontSize: 11, fontWeight: '800', letterSpacing: 0.5 },
  value: { fontSize: 20, fontWeight: '800', fontVariant: ['tabular-nums'] },
  sub: { fontSize: 12, marginTop: 2 },
});
