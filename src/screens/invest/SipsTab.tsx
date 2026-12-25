import React from 'react';
import { View } from 'react-native';
import { Text } from '../../components/AppText';
import { TouchableOpacity } from '../../components/Touchable';
import { money } from '../../components/UI';
import { AppIcon } from '../../components/AppIcon';
import { formatMonthLabel } from '../../utils/date';
import { isRunningSip, platformLabel, RD_CATEGORY } from '../../utils/investmentEntry';
import { styles } from '../InvestmentsScreen.styles';

export type SipsTabProps = {
  activeSubTab: "holdings" | "sips" | "allocation" | "analytics";
  theme: import('../../theme/appTheme').AppTheme;
  portfolioStats: { totalCurrent: number; totalInvested: number; totalMonthlySip: number; activeSipCount: number; netGain: number; returnPercent: number; isPositive: boolean; holdingsCount: number; };
  state: import('../../types/index').HisabState;
  handleMarkAllSipsDone: () => void;
  activeSipsList: import('../../types/index').Investment[];
  /** The SIPs still being paid into (not marked done, not matured). */
  runningSips: import('../../types/index').Investment[];
  openAddModal: () => void;
  thisMonth: string;
  handlePaySipAction: (inv: import('../../types/index').Investment) => void;
  handleToggleStatus: (inv: import('../../types/index').Investment) => void;
};

export function SipsTab({ activeSubTab, theme, state, handleMarkAllSipsDone, activeSipsList, runningSips, openAddModal, thisMonth, handlePaySipAction, handleToggleStatus }: SipsTabProps) {
  if (activeSubTab !== 'sips') return null;
  const month = formatMonthLabel(thisMonth);
  const paidCount = runningSips.filter(s => s.lastPaidMonth === thisMonth).length;
  const allPaid = runningSips.length > 0 && paidCount >= runningSips.length;
  const runningTotal = runningSips.reduce((sum, s) => sum + (Number(s.monthlySip) || 0), 0);

  return (
    <View style={styles.listContainer}>
      {/* This month at a glance, with one tap to mark every due SIP paid */}
      {runningSips.length > 0 ? (
        <View style={[styles.sipBannerCard, { backgroundColor: theme.surface, borderColor: theme.borderSoft || theme.border }]}>
          <View style={styles.sipBannerLeft}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.sipBannerTitle, { color: theme.text }]}>SIPs for {month}</Text>
              <Text style={[styles.sipBannerSub, { color: theme.subtle }]}>
                {paidCount} of {runningSips.length} paid · {money(runningTotal, state.currency)} a month
              </Text>
            </View>
          </View>
          {allPaid ? (
            <View style={[styles.sipActiveStatusPill, { backgroundColor: theme.successSoft }]}>
              <Text style={[styles.sipActiveStatusText, { color: theme.success }]}>✓ All paid</Text>
            </View>
          ) : (
            <TouchableOpacity
              onPress={handleMarkAllSipsDone}
              style={[styles.markAllSipsDoneBtn, { backgroundColor: theme.primary }]}
              activeOpacity={0.85}
              accessibilityLabel={`Mark all SIPs paid for ${month}`}
            >
              <Text style={styles.markAllSipsDoneBtnText}>Mark all paid</Text>
            </TouchableOpacity>
          )}
        </View>
      ) : null}

      {activeSipsList.length === 0 ? (
        <View style={[styles.emptyCard, { backgroundColor: theme.surface, borderColor: theme.borderSoft || theme.border }]}>
          <Text style={{ fontSize: 32 }}>🔄</Text>
          <Text style={[styles.emptyTitle, { color: theme.text }]}>No SIPs yet</Text>
          <Text style={[styles.emptySub, { color: theme.subtle }]}>
            Add a monthly amount to any investment to track it here.
          </Text>
          <TouchableOpacity onPress={openAddModal} style={[styles.addNewAssetBtn, { backgroundColor: theme.primary }]}>
            <AppIcon name="plus" size={15} color="#ffffff" />
            <Text style={styles.addNewAssetBtnText}>Start a SIP</Text>
          </TouchableOpacity>
        </View>
      ) : (
        activeSipsList.map(sipInv => {
          const isPaidThisMonth = sipInv.lastPaidMonth === thisMonth;
          const isRunning = isRunningSip(sipInv);
          const kind = sipInv.category === RD_CATEGORY ? 'RD' : 'SIP';
          const status = !isRunning
            ? { text: sipInv.status === 'matured' ? 'Matured' : 'Done', color: theme.muted, bg: theme.surfaceAlt }
            : isPaidThisMonth
              ? { text: '✓ Paid', color: theme.success, bg: theme.successSoft }
              : { text: 'Due', color: theme.warning, bg: theme.warningSoft };
          const lastPaid = sipInv.lastPaidMonth && !isPaidThisMonth ? ` · last paid ${formatMonthLabel(sipInv.lastPaidMonth)}` : '';

          return (
            <View
              key={sipInv.id}
              style={[styles.sipItemCard, { backgroundColor: theme.surface, borderColor: theme.borderSoft || theme.border }]}
            >
              <View style={styles.sipItemTopRow}>
                <View style={styles.sipItemInfo}>
                  <Text style={[styles.sipItemFundName, { color: theme.text }]} numberOfLines={1}>
                    {sipInv.name}
                  </Text>
                  <Text style={[styles.sipItemSchedule, { color: theme.subtle }]} numberOfLines={1}>
                    {platformLabel(sipInv)} · {kind}{lastPaid}
                  </Text>
                </View>
                <View style={[styles.sipActiveStatusPill, { backgroundColor: status.bg }]}>
                  <Text style={[styles.sipActiveStatusText, { color: status.color }]}>{status.text}</Text>
                </View>
              </View>

              <View style={[styles.sipItemBottomRow, { borderTopColor: theme.borderSoft || theme.border }]}>
                <View>
                  <Text style={[styles.sipAmountLabel, { color: theme.subtle }]}>Every month</Text>
                  <Text style={[styles.sipAmountVal, { color: theme.text }]}>{money(sipInv.monthlySip, state.currency)}</Text>
                </View>

                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  {isRunning ? (
                    <TouchableOpacity
                      onPress={() => handlePaySipAction(sipInv)}
                      style={[
                        styles.logSipInstallmentBtn,
                        { backgroundColor: isPaidThisMonth ? theme.successSoft : theme.primary },
                      ]}
                      activeOpacity={0.85}
                      accessibilityLabel={isPaidThisMonth ? `${sipInv.name} is paid for ${month}` : `Mark ${sipInv.name} paid for ${month}`}
                    >
                      <Text style={[styles.logSipInstallmentBtnText, { color: isPaidThisMonth ? theme.success : '#ffffff' }]}>
                        {isPaidThisMonth ? '✓ Paid' : 'Mark paid'}
                      </Text>
                    </TouchableOpacity>
                  ) : null}

                  <TouchableOpacity
                    onPress={() => handleToggleStatus(sipInv)}
                    style={[
                      styles.iconOnlyActionBtn,
                      isRunning
                        ? { backgroundColor: theme.surfaceAlt, borderColor: theme.borderSoft || theme.border }
                        : { backgroundColor: theme.successSoft, borderColor: theme.successSoft },
                    ]}
                    activeOpacity={0.7}
                    accessibilityLabel={isRunning ? `Mark ${sipInv.name} done` : `Make ${sipInv.name} active again`}
                  >
                    <AppIcon name="check" size={11} color={isRunning ? theme.text : theme.success} />
                  </TouchableOpacity>
                </View>
              </View>
            </View>
          );
        })
      )}
    </View>
  );
}
