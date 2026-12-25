import { Platform, StyleSheet } from 'react-native';

export const styles = StyleSheet.create({
  backupBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  backupBannerText: { flex: 1, fontSize: 13, fontWeight: '700' },
  backupBannerAction: { fontSize: 13, fontWeight: '800' },
  screenContainer: {
    gap: 16,
    paddingBottom: 24,
  },
  /* Wellth balance card */
  wHero: {
    borderRadius: 24,
    borderWidth: 1,
    padding: 18,
    paddingBottom: 16,
    overflow: 'hidden',
  },
  wHeroTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  wBrandRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  wBrandDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#6EE7B7' },
  wBrandText: { color: 'rgba(255,255,255,0.8)', fontSize: 11, fontWeight: '800', letterSpacing: 1.2 },
  wMonthPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  wMonthText: { color: '#ffffff', fontSize: 13, fontWeight: '700' },
  wLabel: { color: 'rgba(255,255,255,0.75)', fontSize: 13, fontWeight: '600' },
  wAmount: { color: '#ffffff', fontSize: 36, fontWeight: '800', letterSpacing: -1, marginTop: 2, fontVariant: ['tabular-nums'] },
  wSub: { color: 'rgba(255,255,255,0.65)', fontSize: 12, fontWeight: '500', marginTop: 2 },
  wDues: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 8, alignSelf: 'flex-start', backgroundColor: 'rgba(255,255,255,0.1)', borderRadius: 999, paddingHorizontal: 10, paddingVertical: 5 },
  wDuesText: { color: '#ffffff', fontSize: 12, fontWeight: '700' },
  wStats: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 16,
  },
  wStat: {
    flex: 1,
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderRadius: 14,
    paddingVertical: 10,
    paddingHorizontal: 10,
  },
  wStatIcon: { width: 24, height: 24, borderRadius: 8, alignItems: 'center', justifyContent: 'center', marginBottom: 6 },
  wStatLabel: { color: 'rgba(255,255,255,0.7)', fontSize: 11, fontWeight: '600' },
  wStatValue: { color: '#ffffff', fontSize: 15, fontWeight: '800', marginTop: 1, fontVariant: ['tabular-nums'] },
  wBudget: { marginTop: 14 },
  wBudgetRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 },
  wBudgetLabel: { color: 'rgba(255,255,255,0.75)', fontSize: 12, fontWeight: '600' },
  wBudgetValue: { color: '#ffffff', fontSize: 12, fontWeight: '700' },
  wBudgetTrack: { height: 6, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.14)', overflow: 'hidden' },
  wBudgetFill: { height: 6, borderRadius: 3 },
  /* Shortcuts grid */
  wActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    borderRadius: 20,
    borderWidth: 1,
    paddingVertical: 14,
    paddingHorizontal: 6,
    rowGap: 14,
  },
  wAction: { width: '25%', alignItems: 'center', gap: 7 },
  wActionIcon: { width: 50, height: 50, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  wActionText: { fontSize: 12, fontWeight: '600' },
  // The extra row under "More": five across, a little smaller.
  wActionSmall: { width: '20%' },
  wActionIconSmall: { width: 44, height: 44, borderRadius: 14 },
  /* 1. TOP ACTION BAR */
  topActionScroll: {
    marginHorizontal: -16,
  },
  topActionScrollContent: {
    paddingHorizontal: 16,
    gap: 8,
  },
  actionChip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 13,
    paddingVertical: 9,
    borderRadius: 999,
    borderWidth: 1,
    gap: 6,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 1,
  },
  actionChipIcon: {
    fontSize: 13,
  },
  actionChipText: {
    fontSize: 12,
    fontWeight: '700',
  },
  importBankChip: {
    backgroundColor: '#7c3aed',
    borderColor: '#6d28d9',
  },
  importBankChipText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '700',
  },
  phonePeActionChip: {
    backgroundColor: '#5f259f',
    borderColor: '#7c3aed',
  },
  phonePeChipText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '800',
  },
  qrActionChip: {
    backgroundColor: '#0f172a',
    borderColor: '#334155',
  },
  qrChipText: {
    color: '#38bdf8',
    fontSize: 12,
    fontWeight: '800',
  },

  /* 2. ✨ AI SMART QUICK ENTRY CARD */
  aiHeaderSparkle: {
    fontSize: 15,
  },

  /* 3. 4 MAIN FINANCIAL KPI CARDS */
  kpiGridContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  kpiCard: {
    width: '48.4%',
    padding: 14,
    borderRadius: 20,
    borderWidth: 1,
    gap: 6,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 6,
    elevation: 1,
  },
  kpiHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 2,
  },
  kpiLabelText: {
    fontSize: 12.5,
    fontWeight: '700',
    flex: 1,
  },
  kpiIconBadge: {
    width: 30,
    height: 30,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  kpiMainValue: {
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  kpiSubDetail: {
    fontSize: 11.5,
    fontWeight: '600',
  },

  /* 4. MONTHLY CASH FLOW BREAKDOWN (BAR CHART) */
  sectionCard: {
    padding: 16,
    borderRadius: 18,
    borderWidth: 1,
    gap: 14,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  cardHeaderSub: {
    fontSize: 11,
    fontWeight: '600',
  },
  netSurplusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3.5,
    borderRadius: 7,
    borderWidth: 1,
  },
  netSurplusText: {
    fontSize: 11,
    fontWeight: '800',
  },

  /* 5. EXPENSES BY CATEGORY */
  donutStageWrapper: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
  },
  donutCircleOuter: {
    width: 140,
    height: 140,
    borderRadius: 70,
    borderWidth: 16,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  donutCenterHole: {
    width: 96,
    height: 96,
    borderRadius: 48,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 10,
  },
  donutCenterTotal: {
    fontSize: 14,
    fontWeight: '900',
  },
  donutCenterLabel: {
    fontSize: 9.5,
    fontWeight: '600',
    marginTop: 1,
  },
  categoryLegendGrid: {
    marginTop: 6,
  },
  // Plain rows split by hairlines, like the entry lists (no boxes inside the card).
  categoryLegendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
  },
  legendLeftCol: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    flex: 1,
    marginRight: 10,
  },
  legendAvatarCircle: {
    width: 42,
    height: 42,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  legendCategoryInfo: {
    flex: 1,
    gap: 5,
  },
  legendCategoryHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  legendCategoryName: {
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: -0.1,
  },
  legendPercentBadge: {
    paddingHorizontal: 6,
    paddingVertical: 1.5,
    borderRadius: 6,
    borderWidth: 1,
  },
  legendPercentText: {
    fontSize: 10.5,
    fontWeight: '800',
  },
  miniCategoryTrack: {
    height: 5,
    width: '100%',
    borderRadius: 3,
    overflow: 'hidden',
  },
  miniCategoryFill: {
    height: '100%',
    borderRadius: 3,
  },
  legendRightCol: {
    alignItems: 'flex-end',
    justifyContent: 'center',
  },
  legendCategoryAmount: {
    fontSize: 13.5,
    fontWeight: '800',
    letterSpacing: -0.2,
  },

  /* 6. RECENT TRANSACTIONS */
  ledgerHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  viewAllPillBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 5,
    paddingHorizontal: 11,
    borderRadius: 20,
    borderWidth: 1,
    gap: 5,
  },
  viewAllPillText: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: -0.1,
  },
  ledgerList: {
    gap: 9,
  },
  ledgerRowCard: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 11,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.03,
    shadowRadius: 4,
    elevation: 1,
  },
  ledgerRowMain: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
  },
  txAvatarCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  txAvatarEmoji: {
    fontSize: 17,
  },
  ledgerTitleBlock: {
    flex: 1,
    gap: 3,
  },
  ledgerTitleText: {
    fontSize: 14,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  ledgerMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    flexWrap: 'wrap',
  },
  categoryPill: {
    paddingHorizontal: 6,
    paddingVertical: 1.5,
    borderRadius: 5,
  },
  categoryPillText: {
    fontSize: 9.5,
    fontWeight: '800',
  },
  methodPill: {
    paddingHorizontal: 5,
    paddingVertical: 1.5,
    borderRadius: 5,
  },
  methodPillText: {
    fontSize: 9,
    fontWeight: '700',
  },
  datePill: {
    paddingHorizontal: 6,
    paddingVertical: 1.5,
    borderRadius: 5,
    borderWidth: 1,
  },
  ledgerDateText: {
    fontSize: 10,
    fontWeight: '600',
  },
  ledgerNotesText: {
    fontSize: 10.5,
    fontStyle: 'italic',
    marginTop: 1,
  },
  ledgerRightBlock: {
    alignItems: 'flex-end',
    gap: 5,
  },
  ledgerAmountText: {
    fontSize: 14.5,
    fontWeight: '900',
    letterSpacing: -0.3,
  },
  ledgerMicroActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  ledgerMicroActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 6,
    borderWidth: 1,
    gap: 3,
  },
  ledgerMicroActionText: {
    fontSize: 10,
    fontWeight: '800',
  },

  /* MODALS */
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    justifyContent: 'flex-end',
  },
  modalCard: {
    width: '100%',
    maxHeight: '85%',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderBottomLeftRadius: 0,
    borderBottomRightRadius: 0,
    borderWidth: 1,
    borderBottomWidth: 0,
    paddingHorizontal: 18,
    paddingTop: 14,
    paddingBottom: Platform.OS === 'ios' ? 34 : 20,
    gap: 12,
  },
  modalHandleBar: {
    width: 38,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#94a3b8',
    opacity: 0.4,
    alignSelf: 'center',
    marginBottom: 4,
  },
  modalHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  modalTitle: {
    fontSize: 16,
    fontWeight: '800',
  },
  modalCloseBtn: {
    padding: 4,
  },
  modalSub: {
    fontSize: 12,
  },
  modalScrollList: {
    maxHeight: 240,
  },
  merchantItemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    borderBottomWidth: 1,
  },
  merchantName: {
    fontSize: 13,
    fontWeight: '700',
  },
  merchantCategory: {
    fontSize: 11,
    marginTop: 2,
  },
  merchantAmount: {
    fontSize: 13,
    fontWeight: '800',
    color: '#dc2626',
  },
  yearlyStatsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  yearlyStatBox: {
    flex: 1,
    padding: 10,
    borderRadius: 10,
    backgroundColor: 'rgba(150, 150, 150, 0.08)',
    gap: 4,
  },
  yearlyStatLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: '#64748b',
  },
  yearlyStatValGreen: {
    fontSize: 15,
    fontWeight: '900',
    color: '#059669',
  },
  yearlyStatValRed: {
    fontSize: 15,
    fontWeight: '900',
    color: '#dc2626',
  },
  yearlyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 8,
    borderBottomWidth: 1,
  },
  yearlyMonthText: {
    fontSize: 12,
    fontWeight: '700',
  },
  yearlyRowAmount: {
    flex: 1.4,
    textAlign: 'right',
    fontSize: 12.5,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  csvGuideBox: {
    padding: 12,
    borderRadius: 12,
    gap: 4,
  },
  csvGuideTitle: {
    fontSize: 12,
    fontWeight: '800',
  },
  csvGuideCode: {
    fontSize: 11,
    fontWeight: '600',
    fontFamily: 'monospace',
  },
  modalDoneBtn: {
    backgroundColor: '#7c3aed',
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: 'center',
    marginTop: 6,
  },
  modalDoneBtnText: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '800',
  },
});
