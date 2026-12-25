import React from 'react';
import { Modal, Pressable, ScrollView, View } from 'react-native';
import { Text } from '../../components/AppText';
import { TouchableOpacity } from '../../components/Touchable';
import { AppIcon } from '../../components/AppIcon';
import { money } from '../../components/UI';
import { formatMonthLabel } from '../../utils/date';
import { styles } from '../DashboardScreen.styles';

export type YearReport = {
  year: number;
  /** One row per month, January first. */
  months: { month: string; income: number; outflow: number }[];
  income: number;
  outflow: number;
};

export type YearlyReportModalProps = {
  activeReportModal: "merchant" | "yearly" | "bank_csv" | null;
  setActiveReportModal: React.Dispatch<React.SetStateAction<"merchant" | "yearly" | "bank_csv" | null>>;
  sheetBottomPadding: number;
  theme: import('../../theme/appTheme').AppTheme;
  state: import('../../types/index').HisabState;
  report: YearReport;
};

export function YearlyReportModal({ activeReportModal, setActiveReportModal, sheetBottomPadding, theme, state, report }: YearlyReportModalProps) {
  const net = report.income - report.outflow;
  // Newest month first, leaving out the empty months before the first entry of the year.
  const firstWithData = report.months.findIndex(m => m.income !== 0 || m.outflow !== 0);
  const rows = firstWithData < 0 ? [] : report.months.slice(firstWithData).reverse();
  return (
    <Modal
      visible={activeReportModal === 'yearly'}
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
            <Text style={[styles.modalTitle, { color: theme.text }]}>{report.year} money in & out</Text>
            <TouchableOpacity
              onPress={() => setActiveReportModal(null)}
              style={styles.modalCloseBtn}
              accessibilityLabel="Close"
            >
              <AppIcon name="close" size={16} color={theme.subtle} />
            </TouchableOpacity>
          </View>

          <View style={styles.yearlyStatsRow}>
            {[
              { label: 'Money in', value: `+${money(report.income, state.currency)}`, color: theme.success },
              { label: 'Money out', value: `-${money(report.outflow, state.currency)}`, color: theme.danger },
              { label: net >= 0 ? 'Saved' : 'Overspent', value: money(Math.abs(net), state.currency), color: net >= 0 ? theme.success : theme.danger },
            ].map(box => (
              <View
                key={box.label}
                style={[styles.yearlyStatBox, { backgroundColor: theme.surfaceAlt }]}
                accessible
                accessibilityLabel={`${box.label} in ${report.year}: ${box.value}`}
              >
                <Text style={[styles.yearlyStatLabel, { color: theme.muted }]}>{box.label}</Text>
                <Text style={[styles.yearlyStatValGreen, { color: box.color }]} numberOfLines={1} adjustsFontSizeToFit>
                  {box.value}
                </Text>
              </View>
            ))}
          </View>

          <Text style={[styles.modalSub, { color: theme.subtle }]}>Month by month</Text>
          <ScrollView style={styles.modalScrollList} keyboardShouldPersistTaps="always">
            {rows.length === 0 ? (
              <Text style={[styles.modalSub, { color: theme.muted, paddingVertical: 16, textAlign: 'center' }]}>
                No entries in {report.year} yet.
              </Text>
            ) : null}
            {rows.map(m => {
              const empty = m.income === 0 && m.outflow === 0;
              return (
                <View
                  key={m.month}
                  style={[styles.yearlyRow, { borderColor: theme.borderSoft || theme.border }]}
                  accessible
                  accessibilityLabel={empty ? `${formatMonthLabel(m.month)}: no entries` : `${formatMonthLabel(m.month)}: in ${money(m.income, state.currency)}, out ${money(m.outflow, state.currency)}`}
                >
                  <Text style={[styles.yearlyMonthText, { color: theme.text, flex: 1 }]}>
                    {formatMonthLabel(m.month).split(' ')[0]}
                  </Text>
                  {empty ? (
                    <Text style={[styles.yearlyRowAmount, { color: theme.subtle }]}>No entries</Text>
                  ) : (
                    <>
                      <Text style={[styles.yearlyRowAmount, { color: theme.success }]} numberOfLines={1}>
                        +{money(m.income, state.currency)}
                      </Text>
                      <Text style={[styles.yearlyRowAmount, { color: theme.danger }]} numberOfLines={1}>
                        -{money(m.outflow, state.currency)}
                      </Text>
                    </>
                  )}
                </View>
              );
            })}
          </ScrollView>

          <TouchableOpacity
            onPress={() => setActiveReportModal(null)}
            style={[styles.modalDoneBtn, { backgroundColor: theme.primary }]}
          >
            <Text style={styles.modalDoneBtnText}>Done</Text>
          </TouchableOpacity>
        </Pressable>
      </Pressable>
    </Modal>
  );
}
