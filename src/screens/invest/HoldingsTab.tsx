import React from 'react';
import { depositInfo } from '../../utils/depositMath';
import { isLic, isRunningSip, isSavingsBox, platformLabel, premiumEveryLabel, premiumPaidFor, RD_CATEGORY } from '../../utils/investmentEntry';
import { View } from 'react-native';
import { Text } from '../../components/AppText';
import { TouchableOpacity } from '../../components/Touchable';
import { money } from '../../components/UI';
import { AppIcon } from '../../components/AppIcon';
import { formatMonthLabel, formatRecordDate, localDateISO } from '../../utils/date';
import { styles } from '../InvestmentsScreen.styles';

export type HoldingsTabProps = {
  activeSubTab: "holdings" | "sips" | "allocation" | "analytics";
  filteredInvestments: import('../../types/index').Investment[];
  theme: import('../../theme/appTheme').AppTheme;
  searchQuery: string;
  openAddModal: () => void;
  getAssetColorTheme: (category?: string | undefined, platform?: string | undefined, name?: string | undefined) => { bg: string; lightBg: string; color: string; emoji: string; };
  state: import('../../types/index').HisabState;
  addToBox: ((inv: import('../../types/index').Investment, amount: number) => void) | undefined;
  takeFromBox: ((inv: import('../../types/index').Investment, amount: number) => void) | undefined;
  setBoxPrompt: React.Dispatch<React.SetStateAction<{ inv: import('../../types/index').Investment; mode: "add" | "take"; } | null>>;
  handleToggleStatus: (inv: import('../../types/index').Investment) => void;
  handlePaySipAction: (inv: import('../../types/index').Investment) => void;
  openEditModal: (inv: import('../../types/index').Investment) => void;
  handleDeleteInvestment: (inv: import('../../types/index').Investment) => void;
  /** "2026-12": a SIP paid this month shows as paid. */
  thisMonth: string;
};

export function HoldingsTab({ activeSubTab, filteredInvestments, theme, searchQuery, openAddModal, getAssetColorTheme, state, addToBox, takeFromBox, setBoxPrompt, handleToggleStatus, handlePaySipAction, openEditModal, handleDeleteInvestment, thisMonth }: HoldingsTabProps) {
  return (
    <>{activeSubTab === 'holdings' && (
      <View style={styles.listContainer}>
        {filteredInvestments.length === 0 ? (
          <View
            style={[
              styles.emptyCard,
              {
                backgroundColor: theme.surface,
                borderColor: theme.borderSoft || theme.border,
              },
            ]}
          >
            <Text style={{ fontSize: 32 }}>💼</Text>
            <Text style={[styles.emptyTitle, { color: theme.text }]}>{searchQuery ? 'No matches' : 'No investments yet'}</Text>
            <Text style={[styles.emptySub, { color: theme.subtle }]}>
              {searchQuery ? 'Try a different name or platform.' : 'Tap "Add Asset" to log your first investment.'}
            </Text>
            <TouchableOpacity onPress={openAddModal} style={[styles.addNewAssetBtn, { backgroundColor: theme.primary }]}>
              <Text style={styles.addNewAssetBtnText}>Add Asset</Text>
            </TouchableOpacity>
          </View>
        ) : (
          filteredInvestments.map(inv => {
            const curVal = Number(inv.currentValue) || 0;
            const invVal = Number(inv.totalInvested) || curVal;
            const retAmt = curVal - invVal;
            const retPct = invVal > 0 ? (retAmt / invVal) * 100 : 0;
            const isPos = retAmt >= 0;
            const isCompleted = inv.status === 'completed';
            const lic = isLic(inv);
            const paidThisMonth = lic ? premiumPaidFor(inv, thisMonth) : inv.lastPaidMonth === thisMonth;
            const assetTheme = getAssetColorTheme(inv.category, inv.platform, inv.name);
    
            return (
              <View
                key={inv.id}
                style={[
                  styles.assetCard,
                  {
                    backgroundColor: theme.surface,
                    borderColor: isCompleted
                      ?theme.successSoft: theme.borderSoft || theme.border,
                  },
                ]}
              >
                {/* Top Row: Avatar + Name + Current Value */}
                <View style={styles.assetCardMainRow}>
                  {/* Category / Platform Icon */}
                  <View
                    style={[
                      styles.assetAvatarCircle,
                      {
                        backgroundColor: assetTheme.lightBg,
                        borderColor: assetTheme.lightBg,
                      },
                    ]}
                  >
                    <Text style={styles.assetAvatarEmoji}>{assetTheme.emoji}</Text>
                  </View>
    
                  {/* Info Column */}
                  <View style={styles.assetInfoCol}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                      <Text style={[styles.assetNameText, { color: theme.text, flex: 1 }]} numberOfLines={1}>
                        {inv.name}
                      </Text>
                      {isCompleted && (
                        <View style={[styles.completedBadgePill, { backgroundColor: theme.successSoft, borderColor: theme.successSoft }]}>
                          <Text style={[styles.completedBadgeText, { color: theme.success }]}>✓ Done</Text>
                        </View>
                      )}
                    </View>
                    <View style={styles.assetPillsRow}>
                      <View style={[styles.categoryBadgePill, { backgroundColor: theme.surfaceAlt || '#f1f5f9' }]}>
                        <Text style={[styles.categoryBadgeText, { color: theme.subtle }]}>
                          {inv.category || 'Asset'}
                        </Text>
                      </View>
                      <View style={[styles.platformBadgePill, { backgroundColor: theme.surfaceAlt || '#f1f5f9' }]}>
                        <Text style={[styles.platformBadgeText, { color: theme.subtle }]}>
                          {platformLabel(inv)}
                        </Text>
                      </View>
                      {lic && Number(inv.premium) > 0 ? (
                        <View style={styles.sipBadgePill}>
                          <Text style={[styles.sipBadgeText, { color: theme.primary }]}>
                            {money(inv.premium || 0, state.currency)} {premiumEveryLabel(inv.premiumEvery)}
                          </Text>
                        </View>
                      ) : null}
                      {Number(inv.monthlySip) > 0 && (
                        <View style={styles.sipBadgePill}>
                          <Text style={[styles.sipBadgeText, { color: theme.primary }]}>
                            {money(inv.monthlySip, state.currency)}/mo {inv.category === RD_CATEGORY ? 'RD' : 'SIP'}
                          </Text>
                        </View>
                      )}
                    </View>
                    {lic && (inv.sumAssured || inv.startDate) ? (
                      <Text style={[styles.depositLine, { color: theme.muted }]} numberOfLines={1}>
                        {[
                          inv.startDate ? `Since ${formatMonthLabel(inv.startDate.slice(0, 7))}` : '',
                          inv.sumAssured ? `Sum assured ${money(inv.sumAssured, state.currency)}` : '',
                        ].filter(Boolean).join(' · ')}
                      </Text>
                    ) : null}
                    {(() => {
                      // FD / RD: rate, maturity date and amount
                      const dep = depositInfo(inv, localDateISO());
                      if (!dep) return null;
                      return (
                        <Text style={[styles.depositLine, { color: dep.matured ? theme.success : theme.muted }]} numberOfLines={2}>
                          {inv.interestRate}% a year · {dep.matured ? 'matured' : 'matures'} {formatRecordDate(dep.maturityDate).label} · {money(dep.maturityValue, state.currency)}
                        </Text>
                      );
                    })()}
                  </View>
    
                  {/* Value & Gain Column (a savings box shows what is saved, not returns) */}
                  <View style={styles.assetValueCol}>
                    {isCompleted && !isSavingsBox(inv) ? (
                      <>
                        <Text style={[styles.assetCurrentValText, { color: retAmt > 0 ? theme.success : retAmt < 0 ? theme.danger : theme.text }]}>
                          {retAmt > 0 ? '+' : retAmt < 0 ? '−' : ''}{money(Math.abs(retAmt), state.currency)}
                        </Text>
                        <Text style={[styles.assetGainText, { color: theme.muted }]}>
                          {retAmt < 0 ? 'loss' : 'profit'} · {money(curVal, state.currency)} taken out
                        </Text>
                      </>
                    ) : (
                    <>
                    <Text style={[styles.assetCurrentValText, { color: theme.text }]}>
                      {money(curVal, state.currency)}
                    </Text>
                    {isSavingsBox(inv) || lic ? (
                      <Text style={[styles.assetGainText, { color: theme.muted }]}>
                        {lic ? 'premiums paid' : inv.targetAmount ? `of ${money(inv.targetAmount, state.currency)}` : 'saved'}
                      </Text>
                    ) : (
                    <Text
                      style={[
                        styles.assetGainText,
                        { color: isPos ? theme.success : theme.danger },
                      ]}
                    >
                      {isPos ? '+' : ''}
                      {money(retAmt, state.currency)} ({isPos ? '+' : ''}{retPct.toFixed(1)}%)
                    </Text>
                    )}
                    </>
                    )}
                  </View>
                </View>
    
                {isSavingsBox(inv) && inv.targetAmount ? (
                  <View style={{ paddingHorizontal: 2, marginTop: 10, gap: 4 }}>
                    <View style={{ height: 8, borderRadius: 4, backgroundColor: theme.surfaceAlt, overflow: 'hidden' }}>
                      <View style={{ height: 8, borderRadius: 4, backgroundColor: curVal >= inv.targetAmount ? theme.success : theme.primary, width: `${Math.min(100, Math.round((curVal / inv.targetAmount) * 100))}%` }} />
                    </View>
                    <Text style={{ color: curVal >= inv.targetAmount ? theme.success : theme.muted, fontSize: 12, fontWeight: '700' }}>
                      {curVal >= inv.targetAmount
                        ? 'Target reached ✓'
                        : `${Math.round((curVal / inv.targetAmount) * 100)}% · ${money(inv.targetAmount - curVal, state.currency)} to go`}
                    </Text>
                  </View>
                ) : null}
    
                {/* Bottom Strip: Invested Cost Basis & Action Buttons */}
                <View
                  style={[
                    styles.assetBottomStrip,
                    { borderTopColor: theme.borderSoft || 'rgba(148, 163, 184, 0.12)' },
                  ]}
                >
                  <Text style={[styles.investedCostText, { color: theme.subtle }]}>
                    Invested: <Text style={{ fontWeight: '700', color: theme.text }}>{money(invVal, state.currency)}</Text>
                  </Text>
    
                  <View style={styles.assetActionsRow}>
                    {isSavingsBox(inv) && addToBox && takeFromBox ? (
                      <>
                        <TouchableOpacity
                          onPress={() => setBoxPrompt({ inv, mode: 'add' })}
                          style={[styles.paySipMiniBtn, { backgroundColor: theme.primary }]}
                          activeOpacity={0.8}
                          accessibilityLabel={`Add money to ${inv.name}`}
                        >
                          <AppIcon name="plus" size={12} color="#ffffff" />
                          <Text style={styles.paySipMiniBtnText}>Add Money</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          onPress={() => setBoxPrompt({ inv, mode: 'take' })}
                          style={[styles.toggleStatusMiniBtn, { backgroundColor: theme.surface, borderColor: theme.border }]}
                          activeOpacity={0.8}
                          accessibilityLabel={`Take money out of ${inv.name}`}
                        >
                          <Text style={[styles.toggleStatusMiniBtnText, { color: theme.text }]}>Take out</Text>
                        </TouchableOpacity>
                      </>
                    ) : (
                    <>
                    {/* Mark Done / Reactivate Button */}
                    <TouchableOpacity
                      onPress={() => handleToggleStatus(inv)}
                      style={[
                        styles.toggleStatusMiniBtn,
                        isCompleted
                          ? { backgroundColor: theme.successSoft, borderColor: theme.successSoft }
                          : { backgroundColor: theme.surface, borderColor: theme.primarySoft },
                      ]}
                      activeOpacity={0.8}
                      accessibilityLabel={isCompleted ? `Make ${inv.name} active again` : `Mark ${inv.name} done`}
                    >
                      <Text
                        style={[
                          styles.toggleStatusMiniBtnText,
                          { color: isCompleted ? theme.success : theme.primary },
                        ]}
                      >
                        {isCompleted ? '↺ Make active' : '✓ Mark done'}
                      </Text>
                    </TouchableOpacity>
    
                    {lic && !isCompleted && Number(inv.premium) > 0 ? (
                      <TouchableOpacity
                        onPress={() => handlePaySipAction(inv)}
                        style={[styles.paySipMiniBtn, { backgroundColor: paidThisMonth ? theme.successSoft : theme.primary }]}
                        activeOpacity={0.8}
                        accessibilityLabel={paidThisMonth ? `${inv.name} premium is paid` : `Pay the premium for ${inv.name}`}
                      >
                        <Text style={[styles.paySipMiniBtnText, paidThisMonth && { color: theme.success }]}>
                          {paidThisMonth ? '✓ Paid' : 'Pay Premium'}
                        </Text>
                      </TouchableOpacity>
                    ) : null}
                    {Number(inv.monthlySip) > 0 && isRunningSip(inv) && (
                      <TouchableOpacity
                        onPress={() => handlePaySipAction(inv)}
                        style={[styles.paySipMiniBtn, { backgroundColor: paidThisMonth ? theme.successSoft : theme.primary }]}
                        activeOpacity={0.8}
                        accessibilityLabel={paidThisMonth ? `${inv.name} is paid this month` : `Pay this month's ${inv.category === RD_CATEGORY ? 'RD' : 'SIP'} for ${inv.name}`}
                      >
                        <Text style={[styles.paySipMiniBtnText, paidThisMonth && { color: theme.success }]}>
                          {paidThisMonth ? '✓ Paid' : inv.category === RD_CATEGORY ? 'Pay RD' : 'Pay SIP'}
                        </Text>
                      </TouchableOpacity>
                    )}
                    </>
                    )}
    
                    <TouchableOpacity
                      onPress={() => openEditModal(inv)}
                      style={[
                        styles.iconOnlyActionBtn,
                        {
                          backgroundColor: theme.surfaceAlt || 'rgba(148, 163, 184, 0.1)',
                          borderColor: theme.borderSoft || theme.border,
                        },
                      ]}
                      activeOpacity={0.7}
                    >
                      <AppIcon name="edit" size={11} color={theme.text} />
                    </TouchableOpacity>
    
                    <TouchableOpacity
                      onPress={() => handleDeleteInvestment(inv)}
                      style={[
                        styles.iconOnlyActionBtn,
                        {
                          backgroundColor: theme.surface,
                          borderColor: theme.dangerSoft,
                        },
                      ]}
                      activeOpacity={0.7}
                    >
                      <AppIcon name="trash" size={11} color={theme.danger} />
                    </TouchableOpacity>
                  </View>
                </View>
              </View>
            );
          })
        )}
      </View>
    )}</>
  );
}
