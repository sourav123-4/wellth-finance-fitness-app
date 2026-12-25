import React, { useMemo } from 'react';
import { Modal, Pressable, ScrollView, View } from 'react-native';
import { Text } from '../../components/AppText';
import { TouchableOpacity } from '../../components/Touchable';
import { AppIcon } from '../../components/AppIcon';
import { money } from '../../components/UI';
import { fromPaise, toPaise } from '../../utils/money';
import { plural } from '../../utils/fastFormat';
import { styles } from '../DashboardScreen.styles';

export type MerchantReportModalProps = {
  activeReportModal: "merchant" | "yearly" | "bank_csv" | null;
  setActiveReportModal: React.Dispatch<React.SetStateAction<"merchant" | "yearly" | "bank_csv" | null>>;
  sheetBottomPadding: number;
  theme: import('../../theme/appTheme').AppTheme;
  /** The entries of the month on screen. */
  monthTxs: import('../../types/index').Transaction[];
  /** "Dec 2026" */
  monthLabel: string;
  state: import('../../types/index').HisabState;
};

/** Spending of the month grouped by payee, biggest first. */
export function MerchantReportModal({ activeReportModal, setActiveReportModal, sheetBottomPadding, theme, monthTxs, monthLabel, state }: MerchantReportModalProps) {
  const visible = activeReportModal === 'merchant';
  const payees = useMemo(() => {
    if (!visible) return [];
    const byName = new Map<string, { name: string; paise: number; count: number; category: string }>();
    for (const t of monthTxs) {
      if (t.type !== 'expense') continue;
      const name = (t.title || '').trim() || 'No name';
      const key = name.toLowerCase();
      const row = byName.get(key) || { name, paise: 0, count: 0, category: t.category };
      row.paise += toPaise(t.amount);
      row.count += 1;
      byName.set(key, row);
    }
    return [...byName.values()].sort((a, b) => b.paise - a.paise).slice(0, 10);
  }, [monthTxs, visible]);

  return (
    <Modal
      visible={visible}
      transparent
      statusBarTranslucent navigationBarTranslucent
      animationType="slide"
      onRequestClose={() => setActiveReportModal(null)}
    >
      <Pressable style={styles.modalBackdrop} onPress={() => setActiveReportModal(null)}>
        <Pressable
          style={[
            styles.modalCard,
            {
              paddingBottom: sheetBottomPadding, backgroundColor: theme.surface,
              borderColor: theme.borderSoft || theme.border,
            },
          ]}
          onPress={e => e.stopPropagation()}
        >
          <View style={styles.modalHandleBar} />
          <View style={styles.modalHeaderRow}>
            <Text style={[styles.modalTitle, { color: theme.text }]}>Top payees</Text>
            <TouchableOpacity
              onPress={() => setActiveReportModal(null)}
              style={styles.modalCloseBtn}
              accessibilityLabel="Close"
            >
              <AppIcon name="close" size={16} color={theme.subtle} />
            </TouchableOpacity>
          </View>
          <Text style={[styles.modalSub, { color: theme.subtle }]}>Where your money went in {monthLabel}</Text>

          <ScrollView style={styles.modalScrollList} keyboardShouldPersistTaps="always">
            {payees.length === 0 ? (
              <Text style={[styles.modalSub, { color: theme.muted, paddingVertical: 16, textAlign: 'center' }]}>
                No spending recorded in {monthLabel} yet.
              </Text>
            ) : (
              payees.map(p => (
                <View
                  key={p.name.toLowerCase()}
                  style={[styles.merchantItemRow, { borderColor: theme.borderSoft || theme.border }]}
                  accessible
                  accessibilityLabel={`${p.name}: ${money(fromPaise(p.paise), state.currency)} over ${plural(p.count, 'payment')}`}
                >
                  <View style={{ flex: 1, minWidth: 0, marginRight: 10 }}>
                    <Text style={[styles.merchantName, { color: theme.text }]} numberOfLines={1}>
                      {p.name}
                    </Text>
                    <Text style={[styles.merchantCategory, { color: theme.subtle }]} numberOfLines={1}>
                      {plural(p.count, 'payment')} · {p.category}
                    </Text>
                  </View>
                  <Text style={[styles.merchantAmount, { color: theme.danger }]}>
                    -{money(fromPaise(p.paise), state.currency)}
                  </Text>
                </View>
              ))
            )}
          </ScrollView>

          <TouchableOpacity
            onPress={() => setActiveReportModal(null)}
            style={[styles.modalDoneBtn, { backgroundColor: theme.primary }]}
          >
            <Text style={styles.modalDoneBtnText}>Close report</Text>
          </TouchableOpacity>
        </Pressable>
      </Pressable>
    </Modal>
  );
}
