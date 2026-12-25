import React, { useCallback, useEffect, useState } from 'react';
import { AppState, Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Text } from '../AppText';
import { TouchableOpacity } from '../Touchable';
import { useAppTheme } from '../../theme/appTheme';
import { useHisabAction, useHisabSelector } from '../../navigation/HisabAppContext';
import { categoryFor, uid } from '../../navigation/hisab/helpers';
import { collectBankAlertPayments, finishBankAlertPayments } from '../../services/bankAlertInbox';
import { AlertPayment, transactionFor } from '../../utils/bankAlerts';
import { formatRecordDate } from '../../utils/date';
import { formatMoney } from '../../utils/money';

const label = (p: AlertPayment) =>
  p.kind === 'card_bill'
    ? `${p.cardBank ? `${p.cardBank} ` : ''}card bill paid`
    : p.kind === 'income'
      ? `Received${p.party ? ` from ${p.party}` : ''}`
      : `${p.party || 'Payment'}${p.method === 'Credit Card' ? ` · ${p.cardBank ? `${p.cardBank} ` : ''}credit card` : ` · ${p.method}`}`;

/**
 * A strip on the Hisab page when payments were read from bank alerts, and the list to add or skip
 * each one. Nothing is added without a tap.
 */
export function BankAlertsReview() {
  const theme = useAppTheme();
  const cards = useHisabSelector(a => a.state.creditCards);
  const currency = useHisabSelector(a => a.state.currency);
  const addCheckedEntries = useHisabAction('addCheckedEntries');
  const [waiting, setWaiting] = useState<AlertPayment[]>([]);
  const [open, setOpen] = useState(false);

  const refresh = useCallback(() => {
    collectBankAlertPayments().then(setWaiting).catch(() => undefined);
  }, []);
  useEffect(() => {
    refresh();
    const sub = AppState.addEventListener('change', s => s === 'active' && refresh());
    return () => sub.remove();
  }, [refresh]);

  const finish = async (list: AlertPayment[], add: boolean) => {
    if (add) addCheckedEntries(list.map(p => transactionFor(p, cards || [], uid, categoryFor)));
    const left = await finishBankAlertPayments(list.map(p => p.alertId));
    setWaiting(left);
    if (!left.length) setOpen(false);
  };

  if (!waiting.length) return null;
  const n = waiting.length;
  return (
    <>
      <TouchableOpacity
        onPress={() => setOpen(true)}
        style={[styles.strip, { backgroundColor: theme.primarySoft, borderColor: theme.accentSoft }]}
        accessibilityLabel="Review payments from bank alerts"
      >
        <Text style={[styles.stripText, { color: theme.text }]}>
          🔔 {n} {n === 1 ? 'payment' : 'payments'} from bank alerts
        </Text>
        <Text style={[styles.stripAction, { color: theme.primary }]}>Review ›</Text>
      </TouchableOpacity>

      <Modal visible={open} transparent statusBarTranslucent animationType="slide" onRequestClose={() => setOpen(false)}>
        <View style={styles.root}>
          <Pressable style={styles.backdrop} onPress={() => setOpen(false)} />
          <View style={[styles.sheet, { backgroundColor: theme.surface, borderColor: theme.border }]}>
            <Text style={[styles.title, { color: theme.text }]}>From bank alerts</Text>
            <Text style={[styles.sub, { color: theme.muted }]}>
              Check each one. Skip any you already added by hand.
            </Text>
            <ScrollView style={styles.list} contentContainerStyle={{ gap: 10 }}>
              {waiting.map(p => (
                <View key={p.alertId} style={[styles.item, { backgroundColor: theme.surfaceAlt, borderColor: theme.borderSoft }]}>
                  <View style={styles.itemTop}>
                    <Text style={[styles.itemName, { color: theme.text }]} numberOfLines={1}>{label(p)}</Text>
                    <Text style={[styles.amount, { color: p.kind === 'income' ? theme.success : theme.text }]}>
                      {p.kind === 'income' ? '+' : ''}{formatMoney(p.amount, currency)}
                    </Text>
                  </View>
                  <Text style={[styles.source, { color: theme.subtle }]} numberOfLines={2}>
                    {formatRecordDate(p.date).label} · {p.source}
                  </Text>
                  <View style={styles.actions}>
                    <TouchableOpacity onPress={() => finish([p], false)} style={[styles.btn, { backgroundColor: theme.surface }]} accessibilityLabel="Skip">
                      <Text style={[styles.btnText, { color: theme.muted }]}>Skip</Text>
                    </TouchableOpacity>
                    <TouchableOpacity onPress={() => finish([p], true)} style={[styles.btn, { backgroundColor: theme.primary }]} accessibilityLabel="Add">
                      <Text style={[styles.btnText, { color: '#ffffff' }]}>Add</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              ))}
            </ScrollView>
            {n > 1 ? (
              <TouchableOpacity onPress={() => finish(waiting, true)} style={[styles.all, { backgroundColor: theme.primary }]}>
                <Text style={[styles.btnText, { color: '#ffffff' }]}>Add all {n}</Text>
              </TouchableOpacity>
            ) : null}
          </View>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  strip: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderWidth: 1, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 11, marginBottom: 12 },
  stripText: { fontSize: 13.5, fontWeight: '700', flex: 1 },
  stripAction: { fontSize: 13.5, fontWeight: '800' },
  root: { flex: 1, justifyContent: 'flex-end' },
  backdrop: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(0,0,0,0.45)' },
  sheet: { maxHeight: '80%', borderTopLeftRadius: 22, borderTopRightRadius: 22, borderWidth: 1, padding: 18, paddingBottom: 34 },
  title: { fontSize: 18, fontWeight: '800' },
  sub: { fontSize: 13, marginTop: 4, marginBottom: 12 },
  list: { flexGrow: 0 },
  item: { borderWidth: 1, borderRadius: 14, padding: 12 },
  itemTop: { flexDirection: 'row', justifyContent: 'space-between', gap: 10 },
  itemName: { fontSize: 14.5, fontWeight: '700', flex: 1 },
  amount: { fontSize: 15, fontWeight: '800' },
  source: { fontSize: 11.5, marginTop: 4 },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 8, marginTop: 10 },
  btn: { paddingHorizontal: 18, paddingVertical: 8, borderRadius: 10 },
  btnText: { fontSize: 13.5, fontWeight: '800' },
  all: { marginTop: 12, paddingVertical: 12, borderRadius: 12, alignItems: 'center' },
});
