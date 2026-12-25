import { SpendDonut } from '../components/SpendDonut';
import { Deferred } from '../components/Deferred';
import { DailyActivityChart } from '../components/DailyActivityChart';
import React, { useMemo, useState } from 'react';
import { ActivityIndicator, Alert, ScrollView, Share, StyleSheet, Text, TextInput, View } from 'react-native';
import { TouchableOpacity } from '../components/Touchable';
import { AppIcon, IconName } from '../components/AppIcon';
import { money } from '../components/UI';
import { useAppTheme } from '../theme/appTheme';
import { FinanceInsight, HisabState, Tab, Transaction } from '../types';
import { useHisabAction } from '../navigation/HisabAppContext';
import { LedgerSummary, monthSummary, netOf } from '../utils/ledger';
import { fromPaise, toPaise } from '../utils/money';
import { formatMonthLabel, localDateISO } from '../utils/date';
import { useSheetBottomPadding } from '../components/useSheetBottomPadding';
import { shareMonthReport } from '../services/shareMonthReport';
import { WellthTodayCard } from '../components/WellthTodayCard';
import { HeroGlow } from '../components/HeroGlow';
import { cmpStr } from '../utils/fastFormat';
import { styles } from './DashboardScreen.styles';
import { ImportCsvModal } from './dashboard/ImportCsvModal';
import { YearlyReportModal, YearReport } from './dashboard/YearlyReportModal';
import { MerchantReportModal } from './dashboard/MerchantReportModal';
import { RecentTransactions } from './dashboard/RecentTransactions';
import { CashFlowCard } from './dashboard/CashFlowCard';
import { getCategoryVisual } from './hisab/TransactionRowCard';
import { requestNewEntry } from './hisab/newEntryRequest';

const DONUT_SIZE = 150;

export const DashboardScreen = React.memo(function DashboardScreen({
  state,
  currentMonth,
  metrics,
  ledger,
  categories,
  quickText,
  setQuickText,
  isRecording,
  isTranscribing,
  saveSmartEntry,
  startRecording,
  stopRecording,
  shiftMonth,
  setMonth,
  removeTransaction,
  editTransaction,
  insights = [],
  onOpenTab,
  onSelectCategory,
  onSelectDay,
  onAddTransaction,
  pendingBackupCount = 0,
  onBackUpNow,
}: {
  state: HisabState;
  currentMonth: string;
  ledger: LedgerSummary;
  metrics: {
    totalIncome: number;
    totalExpenses: number;
    totalInvestments?: number;
    portfolio: number;
    outstanding: number;
    net: number;
    emiDue: number;
    totalEmisPaid: number;
    allTimeIncome?: number;
    allTimeExpenses?: number;
    allTimeBalance?: number;
    totalMoney?: number;
    goalsSaved?: number;
    /** Everything the credit cards owe now. */
    cardDue?: number;
  };
  categories: string[];
  quickText: string;
  setQuickText: (text: string) => void;
  isRecording: boolean;
  isTranscribing: boolean;
  saveSmartEntry: (text?: string) => void;
  startRecording: () => void;
  stopRecording: () => void;
  shiftMonth: (direction: number) => void;
  setMonth?: (monthYear: string) => void;
  removeTransaction: (id: string) => void;
  editTransaction?: (tx: HisabState['transactions'][number]) => void;
  insights?: FinanceInsight[];
  onOpenTab?: (tab: Tab) => void;
  onSelectCategory?: (category: string) => void;
  onSelectDay?: (dateISO: string, typeName?: string) => void;
  onAddTransaction?: () => void;
  /** Records not yet confirmed in the cloud; shows a warning with Back up now. */
  pendingBackupCount?: number;
  onBackUpNow?: () => void;
}) {
  const theme = useAppTheme();
  const sheetBottomPadding = useSheetBottomPadding();
  const setActiveModalOpen = useHisabAction('setActiveModalOpen');
  const setPhonePeModalOpen = useHisabAction('setPhonePeModalOpen');

  // Report & Modal states
  const [activeReportModal, setActiveReportModal] = useState<
    'merchant' | 'yearly' | 'bank_csv' | null
  >(null);

  React.useEffect(() => {
    setActiveModalOpen(Boolean(activeReportModal));
    return () => {
      setActiveModalOpen(false);
    };
  }, [activeReportModal, setActiveModalOpen]);

  const handleSave = () => {
    const textToSave = quickText.trim();
    if (!textToSave) return;
    setQuickText('');
    saveSmartEntry(textToSave);
  };

  // 1. CALCULATE FINANCIAL METRICS & TRANSACTIONS
  const monthTxs = useMemo(() => {
    return state.transactions.filter(t => (t.date || '').startsWith(currentMonth));
  }, [state.transactions, currentMonth]);

  const transactionsToDisplay: Transaction[] = useMemo(() => {
    return [...state.transactions].sort((a, b) => {
      const dateA = a.date || '';
      const dateB = b.date || '';
      if (dateB !== dateA) return dateA < dateB ? 1 : -1;
      return cmpStr(String(b.id || ''), String(a.id || ''));
    });
  }, [state.transactions]);

  // Compute 4 KPI values strictly from real ledger metrics
  const monthIncome = metrics.totalIncome || 0;
  const monthDailyExpenses = metrics.totalExpenses || 0;
  const monthEmisPaid = metrics.totalEmisPaid || 0;
  const monthTotalExpenses = monthDailyExpenses + monthEmisPaid;

  // Net of every month before this one, from the per-month ledger summary (no full scans).
  const previousMonthCarryover = useMemo(() => {
    let paise = 0;
    ledger.months.forEach((m, key) => {
      if (key < currentMonth) paise += toPaise(netOf(m.totals));
    });
    return fromPaise(paise);
  }, [ledger, currentMonth]);

  // Money in the bank: past months carried in + this month's bank in/out, where card spends wait
  // for the bill payment.
  const cardDuesTotal = metrics.cardDue || 0;
  const monthBankNet = netOf(monthSummary(ledger, currentMonth).totals);
  // Card dues are owed but not gone yet: they come out when the bill is paid, so they are not taken off here.
  const moneyAvailableThisCycle = previousMonthCarryover + monthBankNet;

  const monthInvested = metrics.totalInvestments || 0;

  const exactCurrentBalance = metrics.allTimeBalance !== undefined ? metrics.allTimeBalance : 0;

  // 2. CATEGORY BREAKDOWN (exact real math across current cycle expenses)
  const categoryData = useMemo(() => {
    const expensesByCategory: Record<string, number> = {};

    monthTxs.forEach(t => {
      if (t.type === 'expense') {
        const cat = (t.category || 'Others').trim();
        expensesByCategory[cat] = (expensesByCategory[cat] || 0) + Number(t.amount || 0);
      }
    });

    const categoriesList = Object.keys(expensesByCategory).sort(
      (a, b) => expensesByCategory[b] - expensesByCategory[a]
    );

    const totalExp = categoriesList.reduce((acc, cat) => acc + (expensesByCategory[cat] || 0), 0);

    const colorPalette = [
      theme.primary,
      theme.success,
      theme.warning,
      theme.danger,
      theme.primary,
      '#06b6d4',
      '#ec4899',
      '#14b8a6',
      theme.warning,
    ];

    return categoriesList.map((cat, idx) => {
      const amount = expensesByCategory[cat] || 0;
      const percentage = totalExp > 0 ? Math.round((amount / totalExp) * 100) : 0;
      const color = colorPalette[idx % colorPalette.length];
      return { category: cat, amount, percentage, color };
    });
  }, [monthTxs, theme.primary, theme.success, theme.warning, theme.danger]);

  // 3. YEAR REPORT: the year of the month on screen, month by month from January
  // (all twelve for a past year, up to this month for the current one).
  const yearReport: YearReport = useMemo(() => {
    const now = new Date();
    const year = Number(currentMonth.slice(0, 4)) || now.getFullYear();
    const lastMonth = year < now.getFullYear() ? 12 : year === now.getFullYear() ? now.getMonth() + 1 : Number(currentMonth.slice(5, 7)) || 12;
    const months: YearReport['months'] = [];
    let incomePaise = 0;
    let outflowPaise = 0;
    for (let m = 1; m <= lastMonth; m++) {
      const mStr = `${year}-${String(m).padStart(2, '0')}`;
      const t = monthSummary(ledger, mStr).totals;
      const outPaise = toPaise(t.expense) + toPaise(t.emi) + toPaise(t.investment);
      incomePaise += toPaise(t.income);
      outflowPaise += outPaise;
      months.push({ month: mStr, income: t.income, outflow: fromPaise(outPaise) });
    }
    return { year, months, income: fromPaise(incomePaise), outflow: fromPaise(outflowPaise) };
  }, [ledger, currentMonth]);

  // Cash Flow Breakdown Dynamic Scale
  const cashFlowChartScale = useMemo(() => {
    const highestVal = Math.max(
      monthIncome,
      monthDailyExpenses,
      monthInvested,
      monthEmisPaid,
      1000
    );
    // Three equal steps of a round size, so the axis reads ₹9k / ₹6k / ₹3k rather than
    // ₹10k / ₹6.7k / ₹3.3k, with the tallest bar filling most of the chart.
    const rawStep = (highestVal * 1.1) / 3;
    const magnitude = Math.pow(10, Math.floor(Math.log10(rawStep)));
    const f = rawStep / magnitude;
    const step1 = ([1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].find(n => f <= n) || 10) * magnitude;
    const step2 = step1 * 2;
    const roundedMax = step1 * 3;

    const formatCompact = (amt: number) => {
      if (amt <= 0) return '₹0';
      if (amt >= 100000) {
        const l = amt / 100000;
        return `₹${l % 1 === 0 ? l : l.toFixed(1)}L`;
      }
      if (amt >= 1000) {
        const k = amt / 1000;
        return `₹${k % 1 === 0 ? k : k.toFixed(1)}k`;
      }
      return `₹${amt}`;
    };

    return {
      maxScale: roundedMax,
      yLabels: [
        formatCompact(roundedMax),
        formatCompact(step2),
        formatCompact(step1),
        '₹0',
      ],
      formatCompact,
    };
  }, [monthIncome, monthDailyExpenses, monthInvested, monthEmisPaid]);

  const quickSuggestions = [
    '☕ Tea ₹20',
    '🛒 Groceries ₹450',
    '⛽ Petrol ₹500',
    '⚡ Bills ₹1,200',
    '🍔 Lunch ₹250',
  ];

  // Top action handlers
  const [pdfBusy, setPdfBusy] = useState(false);
  // A real PDF statement for the month shown: totals, categories against budget, every entry.
  const handlePrintPdfStatement = async () => {
    if (pdfBusy) return;
    setPdfBusy(true);
    try {
      await shareMonthReport({
        monthYear: currentMonth,
        currency: state.currency,
        transactions: state.transactions,
        budgets: state.budgets,
      });
    } catch {
      Alert.alert('Could not make the PDF', 'Try again, or use Export CSV instead.');
    } finally {
      setPdfBusy(false);
    }
  };

  const handleExportCsv = async () => {
    const header = 'Date,Description,Category,Payment Method,Type,Amount,Notes\n';
    const rows = transactionsToDisplay
      .map(
        t =>
          `"${t.date}","${t.title.replace(/"/g, '""')}","${t.category}","${
            t.paymentMethod
          }","${t.type}","${t.amount}","${(t.notes || '').replace(/"/g, '""')}"`
      )
      .join('\n');
    const csvContent = header + rows;
    try {
      await Share.share({
        message: csvContent,
        title: `Hisab_Transactions_${currentMonth}.csv`,
      });
    } catch {
      // ignore
    }
  };
  return (
    <View style={styles.screenContainer}>
      {pendingBackupCount > 0 ? (
        <TouchableOpacity
          onPress={onBackUpNow}
          activeOpacity={0.8}
          style={[styles.backupBanner, { backgroundColor: theme.warningSoft, borderColor: theme.warning }]}
          accessibilityRole="button"
          accessibilityLabel={`${pendingBackupCount} records not backed up yet. Back up now`}
        >
          <Text style={[styles.backupBannerText, { color: theme.text }]} numberOfLines={2}>
            ⚠ {pendingBackupCount} {pendingBackupCount === 1 ? 'record is' : 'records are'} not backed up yet
          </Text>
          <Text style={[styles.backupBannerAction, { color: theme.primary }]}>Back up now</Text>
        </TouchableOpacity>
      ) : null}

      {/* 1. WELLTH BALANCE CARD: the month at a glance */}
      <View style={[styles.wHero, { backgroundColor: theme.hero, borderColor: theme.heroBorder }]}>
        <HeroGlow radius={23} accent="#34d399" />
        <View style={styles.wHeroTop}>
          <View style={styles.wBrandRow}>
            <View style={styles.wBrandDot} />
            <Text style={styles.wBrandText}>WELLTH · MONEY</Text>
          </View>
          <View style={styles.wMonthPill}>
            <TouchableOpacity onPress={() => shiftMonth(-1)} hitSlop={10} accessibilityLabel="Previous month">
              <AppIcon name="chevron-left" size={14} color="#ffffff" />
            </TouchableOpacity>
            <TouchableOpacity onPress={() => setMonth?.(localDateISO().slice(0, 7))} accessibilityLabel="Go to this month">
              <Text style={styles.wMonthText}>{formatMonthLabel(currentMonth)}</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={() => shiftMonth(1)} hitSlop={10} accessibilityLabel="Next month">
              <AppIcon name="chevron-right" size={14} color="#ffffff" />
            </TouchableOpacity>
          </View>
        </View>

        <Text style={styles.wLabel}>Available this month</Text>
        <Text
          style={[styles.wAmount, moneyAvailableThisCycle < 0 && { color: '#FFB4B6' }]}
          numberOfLines={1}
          adjustsFontSizeToFit
        >
          {money(moneyAvailableThisCycle, state.currency)}
        </Text>
        <Text style={styles.wSub} numberOfLines={1}>
          Carried in {money(previousMonthCarryover, state.currency)} · Bank {money(exactCurrentBalance, state.currency)}
        </Text>
        {cardDuesTotal > 0 ? (
          <TouchableOpacity onPress={() => onOpenTab?.('loans')} activeOpacity={0.8} style={styles.wDues}>
            <AppIcon name="trading" size={12} color="#FDA4AF" />
            <Text style={styles.wDuesText}>Card dues {money(cardDuesTotal, state.currency)} · pay later ›</Text>
          </TouchableOpacity>
        ) : null}

        <View style={styles.wStats}>
          {([
            { label: 'Income', value: monthIncome, icon: 'arrow-up', tint: '#6EE7B7', onPress: () => (onOpenTab ? onOpenTab('salary') : onSelectCategory?.('Income')) },
            { label: 'Spent', value: monthTotalExpenses, icon: 'arrow-down', tint: '#FDA4AF', onPress: () => (onSelectCategory ? onSelectCategory('all') : onOpenTab?.('hisab')) },
            { label: 'Invested', value: monthInvested, icon: 'invest', tint: '#A5B4FC', onPress: () => onOpenTab?.('invest') },
          ] as { label: string; value: number; icon: IconName; tint: string; onPress: () => void }[]).map(stat => (
            <TouchableOpacity key={stat.label} style={styles.wStat} onPress={stat.onPress} activeOpacity={0.75}>
              <View style={[styles.wStatIcon, { backgroundColor: 'rgba(255,255,255,0.12)' }]}>
                <AppIcon name={stat.icon} size={13} color={stat.tint} />
              </View>
              <Text style={styles.wStatLabel}>{stat.label}</Text>
              <Text style={styles.wStatValue} numberOfLines={1} adjustsFontSizeToFit>
                {money(stat.value, state.currency)}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {(() => {
          const budget = Object.values(state.budgets || {}).reduce((sum, v) => sum + (Number(v) || 0), 0);
          if (!(budget > 0)) return null;
          const used = monthDailyExpenses / budget;
          const over = used > 1;
          return (
            <TouchableOpacity style={styles.wBudget} onPress={() => onOpenTab?.('budgets')} activeOpacity={0.8}>
              <View style={styles.wBudgetRow}>
                <Text style={styles.wBudgetLabel}>Monthly budget</Text>
                <Text style={[styles.wBudgetValue, over && { color: '#FFB4B6' }]}>
                  {money(monthDailyExpenses, state.currency)} of {money(budget, state.currency)}
                </Text>
              </View>
              <View style={styles.wBudgetTrack}>
                <View
                  style={[
                    styles.wBudgetFill,
                    { width: `${Math.min(100, Math.round(used * 100))}%`, backgroundColor: over ? '#FF8A8E' : used > 0.8 ? '#F5B544' : '#6EE7B7' },
                  ]}
                />
              </View>
            </TouchableOpacity>
          );
        })()}
      </View>

      {/* 2. SHORTCUTS */}
      <View style={[styles.wActions, { backgroundColor: theme.surface, borderColor: theme.borderSoft }]}>
        {([
          { label: 'Scan & pay', icon: 'scan', onPress: () => setPhonePeModalOpen(true), strong: true },
          {
            label: 'Add entry',
            icon: 'plus',
            tint: '#10b981',
            onPress: () => {
              requestNewEntry();
              onAddTransaction?.();
            },
          },
          { label: pdfBusy ? 'Making…' : 'Statement', icon: 'document', tint: '#0ea5e9', onPress: handlePrintPdfStatement },
          { label: 'Export', icon: 'upload', tint: '#f59e0b', onPress: handleExportCsv },
          { label: 'Udhar', icon: 'debts', tint: '#ec4899', onPress: () => onOpenTab?.('debts') },
          { label: 'Payees', icon: 'users', tint: '#8b5cf6', onPress: () => setActiveReportModal('merchant') },
          { label: 'Yearly', icon: 'calendar', tint: '#6366f1', onPress: () => setActiveReportModal('yearly') },
          { label: 'Import', icon: 'download', tint: '#14b8a6', onPress: () => setActiveReportModal('bank_csv') },
        ] as { label: string; icon: IconName; tint?: string; onPress: () => void; strong?: boolean }[]).map(action => (
          <TouchableOpacity key={action.label} style={styles.wAction} onPress={action.onPress} activeOpacity={0.75} accessibilityRole="button" accessibilityLabel={action.label}>
            <View
              style={[
                styles.wActionIcon,
                { backgroundColor: action.strong ? theme.primary : `${action.tint || theme.primary}${theme.dark ? '29' : '1A'}` },
              ]}
            >
              <AppIcon name={action.icon} size={20} color={action.strong ? theme.primaryText : action.tint || theme.primary} />
            </View>
            <Text style={[styles.wActionText, { color: theme.text }]} numberOfLines={1}>
              {action.label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* 3. Today across both apps */}
      <WellthTodayCard style={{ marginBottom: 0 }} />

      {/* 2. ✨ AI SMART QUICK ENTRY CARD */}
      <View
        style={[
          styles.aiCardContainer,
          {
            backgroundColor: theme.surface,
            borderColor: theme.primarySoft,
          },
        ]}
      >
        <View style={styles.aiCardHeaderRow}>
          <View style={styles.aiHeaderLeft}>
            <View
              style={[
                styles.aiSparkleBadge,
                {
                  backgroundColor: theme.primarySoft,
                  borderColor: theme.primarySoft,
                },
              ]}
            >
              <AppIcon name="spark" size={16} color={theme.primary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text
                style={[
                  styles.aiHeaderTitle,
                  { color: theme.primary },
                ]}
              >
                Quick add
              </Text>
              <Text style={[styles.aiHeaderSubtitle, { color: theme.subtle }]}>
                Type or say it — amount and category are picked up
              </Text>
            </View>
          </View>
        </View>

        <View
          style={[
            styles.aiInputWrapper,
            {
              backgroundColor: theme.surface,
              borderColor: theme.borderSoft || theme.border,
            },
          ]}
        >
          <TextInput
            style={[styles.aiTextInput, { color: theme.text }]}
            placeholder="e.g. 350 groceries, 500 petrol..."
            placeholderTextColor={theme.subtle}
            value={quickText}
            onChangeText={setQuickText}
            onSubmitEditing={handleSave}
            returnKeyType="done"
          />
          <View style={styles.aiInputActions}>
            <TouchableOpacity
              onPress={isRecording ? stopRecording : startRecording}
              disabled={isTranscribing}
              style={[
                styles.aiMicButton,
                { backgroundColor: theme.primarySoft },
                isRecording && styles.aiMicButtonActive,
              ]}
              activeOpacity={0.7}
            >
              {isTranscribing ? (
                <ActivityIndicator size="small" color={theme.primary} />
              ) : (
                <AppIcon
                  name="voice"
                  size={16}
                  color={isRecording ? '#ffffff' : theme.primary}
                />
              )}
            </TouchableOpacity>

            <TouchableOpacity
              onPress={handleSave}
              style={[styles.aiSaveButton, { backgroundColor: theme.primary }]}
              hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
              activeOpacity={0.8}
              disabled={quickText.trim().length === 0}
            >
              <Text style={styles.aiSaveButtonText}>+ Add</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Quick Suggestion Chips */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.aiSuggestionsRow}
          keyboardShouldPersistTaps="always"
        >
          {quickSuggestions.map((suggestion, sIdx) => (
            <TouchableOpacity
              key={sIdx}
              onPress={() => setQuickText(suggestion.replace(/^[^\s]+\s/, ''))}
              style={[
                styles.aiSuggestionChip,
                {
                  backgroundColor: theme.primarySoft,
                  borderColor: theme.primarySoft,
                },
              ]}
              activeOpacity={0.7}
            >
              <Text
                style={[
                  styles.aiSuggestionText,
                  { color: theme.primary },
                ]}
              >
                {suggestion}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      {/* 4. MONTHLY CASH FLOW BREAKDOWN (BAR CHART) */}
      <CashFlowCard theme={theme} currentMonth={currentMonth} cashFlowChartScale={cashFlowChartScale} onOpenTab={onOpenTab} onSelectCategory={onSelectCategory} monthIncome={monthIncome} monthDailyExpenses={monthDailyExpenses} monthInvested={monthInvested} monthEmisPaid={monthEmisPaid} />

      {/* Day-by-day activity for the month */}
      {/* Below the fold: drawn a frame after the page opens, so it never delays opening Home. */}
      <Deferred minHeight={280}>
        <DailyActivityChart transactions={monthTxs} month={currentMonth} currency={state.currency} onOpenDay={onSelectDay} />
      </Deferred>

      {/* 5. EXPENSES BY CATEGORY */}
      <View
        style={[
          styles.sectionCard,
          {
            backgroundColor: theme.surface,
            borderColor: theme.borderSoft || theme.border,
          },
        ]}
      >
        <View style={styles.cardHeaderRow}>
          <Text style={[styles.cardTitle, { color: theme.text }]}>
            Spending by category
          </Text>
          <Text style={[styles.cardHeaderSub, { color: theme.subtle }]}>
            {categoryData.length} categories
          </Text>
        </View>

        {/* Visual Multi-Segment Donut Stage */}
        <TouchableOpacity
          activeOpacity={0.8}
          onPress={() => onSelectCategory ? onSelectCategory('all') : onOpenTab?.('hisab')}
          style={styles.donutStageWrapper}
        >
          <Deferred minHeight={DONUT_SIZE}>
          <SpendDonut
            segments={categoryData.map(item => ({
              key: item.category,
              value: item.amount,
              color: getCategoryVisual(item.category, 'expense', !!theme.dark).color,
            }))}
            trackColor={theme.borderSoft}
            centerTop={money(monthDailyExpenses, state.currency)}
            centerBottom="Total spent"
            textColor={theme.text}
            subtleColor={theme.subtle}
          />
          </Deferred>
        </TouchableOpacity>

        {/* Category Legend & Values */}
        {categoryData.length === 0 ? (
          <View style={{ paddingVertical: 20, alignItems: 'center', justifyContent: 'center' }}>
            <Text style={{ color: theme.subtle, fontSize: 13, fontWeight: '600' }}>
              No expenses recorded for {formatMonthLabel(currentMonth)}
            </Text>
          </View>
        ) : (
          <View style={styles.categoryLegendGrid}>
            {categoryData.map((item, idx) => {
              const visual = getCategoryVisual(item.category, 'expense', !!theme.dark);
              return (
                <TouchableOpacity
                  key={idx}
                  activeOpacity={0.7}
                  onPress={() => onSelectCategory ? onSelectCategory(item.category) : onOpenTab?.('hisab')}
                  style={[
                    styles.categoryLegendRow,
                    idx > 0 ? { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: theme.border } : null,
                  ]}
                >
                  <View style={styles.legendLeftCol}>
                    <View
                      style={[
                        styles.legendAvatarCircle,
                        {
                          backgroundColor: visual.bg,
                        },
                      ]}
                    >
                      <Text style={styles.legendAvatarEmoji}>
                        {visual.emoji}
                      </Text>
                    </View>
                    <View style={styles.legendCategoryInfo}>
                      <View style={styles.legendCategoryHeader}>
                        <Text
                          style={[styles.legendCategoryName, { color: theme.text }]}
                          numberOfLines={1}
                        >
                          {item.category}
                        </Text>
                        <View
                          style={[
                            styles.legendPercentBadge,
                            {
                              backgroundColor: visual.pillBg,
                              borderColor: visual.border,
                            },
                          ]}
                        >
                          <Text
                            style={[
                              styles.legendPercentText,
                              { color: visual.pillColor },
                            ]}
                          >
                            {item.percentage}%
                          </Text>
                        </View>
                      </View>
                      <View
                        style={[
                          styles.miniCategoryTrack,
                          {
                            backgroundColor: theme.surfaceAlt,
                          },
                        ]}
                      >
                        <View
                          style={[
                            styles.miniCategoryFill,
                            {
                              width: `${Math.max(item.percentage, 5)}%`,
                              backgroundColor: visual.color,
                            },
                          ]}
                        />
                      </View>
                    </View>
                  </View>
                  <View style={styles.legendRightCol}>
                    <Text
                      style={[styles.legendCategoryAmount, { color: theme.text }]}
                    >
                      {money(item.amount, state.currency)}
                    </Text>
                  </View>
                </TouchableOpacity>
              );
            })}
          </View>
        )}
      </View>

      {/* 6. RECENT TRANSACTIONS */}
      <RecentTransactions theme={theme} transactionsToDisplay={transactionsToDisplay} onOpenTab={onOpenTab} state={state} editTransaction={editTransaction} removeTransaction={removeTransaction} />

      {/* MODAL: MERCHANT REPORT */}
      <MerchantReportModal activeReportModal={activeReportModal} setActiveReportModal={setActiveReportModal} sheetBottomPadding={sheetBottomPadding} theme={theme} monthTxs={monthTxs} monthLabel={formatMonthLabel(currentMonth)} state={state} />

      {/* MODAL: YEARLY REPORT */}
      <YearlyReportModal activeReportModal={activeReportModal} setActiveReportModal={setActiveReportModal} sheetBottomPadding={sheetBottomPadding} theme={theme} state={state} report={yearReport} />

      {/* MODAL: IMPORT BANK CSV */}
      <ImportCsvModal activeReportModal={activeReportModal} setActiveReportModal={setActiveReportModal} sheetBottomPadding={sheetBottomPadding} theme={theme} />
    </View>
  );
});
