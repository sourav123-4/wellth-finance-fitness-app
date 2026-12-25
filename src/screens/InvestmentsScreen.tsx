import { Deferred } from '../components/Deferred';
import { adoptLicEntries, bookedProfit, FD_CATEGORY, heldValue, isDone, isLic, isRunningSip, isSavingsBox, LIC_CATEGORY, looseLicEntries, missingPremiumEntries, platformLabel, PPF_CATEGORY, RD_CATEGORY, SAVINGS_BOX_CATEGORY } from '../utils/investmentEntry';
import { AmountPromptModal } from '../components/AmountPromptModal';
import React, { useMemo, useState } from 'react';
import { Alert, ScrollView, View } from 'react-native';
import { Text, TextInput } from '../components/AppText';
import { TouchableOpacity } from '../components/Touchable';
import { money } from '../components/UI';
import { AppIcon } from '../components/AppIcon';
import { useAppTheme } from '../theme/appTheme';
import { AiQuickLine } from '../components/AiQuickLine';
import { HisabPatch, HisabState, Investment } from '../types';
import { useHisabAction } from '../navigation/HisabAppContext';
import { formatMonthLabel, localDateISO, localMonthISO } from '../utils/date';
import { HeroGlow } from '../components/HeroGlow';
import { StatStrip } from '../components/StatStrip';
import { useSheetBottomPadding } from '../components/useSheetBottomPadding';
import { styles } from './InvestmentsScreen.styles';
import { InvestmentFormModal } from './invest/InvestmentFormModal';
import { SipsTab } from './invest/SipsTab';
import { HoldingsTab } from './invest/HoldingsTab';
import { plural } from '../utils/fastFormat';

/** One colour per kind of investment, biggest first; the same order in the top bar and the Allocation tab. */
const ALLOCATION_COLORS = ['#38bdf8', '#a78bfa', '#fbbf24', '#34d399', '#f472b6'];
/** Growth tab: 12% a year, the usual long-run guess for equity funds. Deposits use their own rate. */
const GROWTH_RATE = 0.12;

function sharePercent(value: number, total: number) {
  const pct = total > 0 ? (value / total) * 100 : 0;
  return pct > 0 && pct < 1 ? '<1%' : `${Math.round(pct)}%`;
}

export const InvestmentsScreen = React.memo(function InvestmentsScreen({
  state,
  currentMonth,
  form,
  setForm,
  patch,
  addInvestment,
  paySip,
  removeInvestment,
  addToBox,
  takeFromBox,
  addFromLine,
}: {
  state: HisabState;
  currentMonth?: string;
  form: any;
  setForm: (form: any) => void;
  patch?: HisabPatch;
  addInvestment: (payload?: Partial<Investment> & { deductNow?: boolean }) => void;
  paySip: (inv: Investment) => void;
  removeInvestment: (id: string) => void;
  addToBox?: (inv: Investment, amount: number) => void;
  takeFromBox?: (inv: Investment, amount: number) => void;
  /** "Add with AI": one typed line; resolves to an error to show, or null when saved. */
  addFromLine?: (text: string) => Promise<string | null>;
}) {
  const theme = useAppTheme();
  const sheetBottomPadding = useSheetBottomPadding();
  const setActiveModalOpen = useHisabAction('setActiveModalOpen');
  const showToast = useHisabAction('showToast');
  const thisMonth = currentMonth || localMonthISO();
  const [addModalVisible, setAddModalVisible] = useState(false);

  React.useEffect(() => {
    setActiveModalOpen(addModalVisible);
    return () => {
      setActiveModalOpen(false);
    };
  }, [addModalVisible, setActiveModalOpen]);
  const [editingInvId, setEditingInvId] = useState<string | null>(null);
  // Savings box: the box and what to do (put money in or take it out).
  const [boxPrompt, setBoxPrompt] = useState<{ inv: Investment; mode: 'add' | 'take' } | null>(null);
  const [activeSubTab, setActiveSubTab] = useState<'holdings' | 'sips' | 'allocation' | 'analytics'>('holdings');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedPlatformFilter, setSelectedPlatformFilter] = useState<string>('all');
  const [selectedStatusFilter, setSelectedStatusFilter] = useState<'all' | 'active' | 'completed'>('all');

  // Local state form for adding/editing investments
  const [invForm, setInvForm] = useState({
    name: '',
    platform: 'Groww',
    category: 'Mutual Fund',
    type: 'SIP',
    status: 'active' as 'active' | 'completed',
    currentValue: '',
    totalInvested: '',
    monthlySip: '',
    notes: '',
    deductNow: true,
    interestRate: '',
    tenureMonths: '',
    targetAmount: '',
    premium: '',
    premiumEvery: 12,
    sumAssured: '',
    startDate: '',
    premiumsFrom: '',
    addMissing: false,
  });
  const isBox = invForm.category === SAVINGS_BOX_CATEGORY;
  const isFD = invForm.category === FD_CATEGORY;
  const isRD = invForm.category === RD_CATEGORY;
  const isLicForm = invForm.category === LIC_CATEGORY;
  // FD / RD / PPF are bank deposits: no broker, and an RD's monthly deposit replaces the SIP.
  const pickCategory = (cat: string) =>
    setInvForm({
      ...invForm,
      category: cat,
      type: cat === RD_CATEGORY ? 'RD' : cat === FD_CATEGORY || cat === PPF_CATEGORY ? 'Lump Sum' : invForm.type === 'RD' || invForm.type === 'Lump Sum' || invForm.type === 'Premium' ? 'SIP' : invForm.type,
      platform: [FD_CATEGORY, RD_CATEGORY, PPF_CATEGORY].includes(cat) && ['Groww', 'Zerodha', 'Upstox'].includes(invForm.platform) ? '' : invForm.platform,
      monthlySip: cat === FD_CATEGORY || cat === SAVINGS_BOX_CATEGORY ? '' : invForm.monthlySip,
      ...(invForm.category === LIC_CATEGORY && cat !== LIC_CATEGORY ? { deductNow: !editingInvId, platform: '' } : {}),
      ...(cat === SAVINGS_BOX_CATEGORY ? { type: 'Savings', platform: 'Home', interestRate: '', tenureMonths: '' } : {}),
      // An LIC policy is usually years old: track it without taking past premiums from today's balance.
      ...(cat === LIC_CATEGORY ? { type: 'Premium', platform: 'LIC', monthlySip: '', interestRate: '', tenureMonths: '', deductNow: false } : {}),
    });

  // LIC payments typed into Daily Hisab before LIC counted as an investment: offer to move them here.
  const looseLic = useMemo(() => looseLicEntries(state.transactions || []), [state.transactions]);
  const looseLicTotal = useMemo(() => looseLic.reduce((sum, t) => sum + t.amount, 0), [looseLic]);

  const handleAdoptLic = () => {
    if (!patch || !looseLic.length) return;
    Alert.alert(
      'Add LIC payments to Investments?',
      `${plural(looseLic.length, 'payment')} (${money(looseLicTotal, state.currency)}) will move from expenses to investments and show under an LIC policy you can edit. Your balance stays the same.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Add',
          onPress: () => {
            const newId = `${Date.now()}-lic`;
            // Worked out on what is on screen for the message; the save works on the latest data.
            const preview = adoptLicEntries(state, newId);
            patch(current => {
              const result = adoptLicEntries(current, newId);
              return result ? { transactions: result.transactions, investments: result.investments } : {};
            });
            if (preview) {
              showToast({
                title: 'LIC added to Investments',
                message: `${plural(preview.moved, 'payment')} · ${money(preview.total, state.currency)} now under ${preview.names.join(', ')}`,
                type: 'success',
              });
              setActiveSubTab('holdings');
            }
          },
        },
      ],
    );
  };

  // Active list of investments: use state.investments
  const displayInvestments: Investment[] = useMemo(() => {
    return state.investments || [];
  }, [state.investments]);

  // Overall Portfolio Totals
  const portfolioStats = useMemo(() => {
    let totalCurrent = 0;
    let totalInvested = 0;
    let totalMonthlySip = 0;
    let activeSipCount = 0;
    // Done holdings were taken out: only their profit is kept, apart from what is still invested.
    let booked = 0;
    let doneCount = 0;

    displayInvestments.forEach(inv => {
      if (isDone(inv)) {
        doneCount += 1;
        if (!isSavingsBox(inv)) booked += bookedProfit(inv);
        return;
      }
      const cur = Number(inv.currentValue) || 0;
      const invst = Number(inv.totalInvested) || cur;
      const sip = Number(inv.monthlySip) || 0;

      totalCurrent += cur;
      totalInvested += invst;
      // Monthly SIP counts only SIPs still being paid into.
      if (sip > 0 && isRunningSip(inv)) {
        totalMonthlySip += sip;
        activeSipCount += 1;
      }
    });

    const netGain = totalCurrent - totalInvested;
    const returnPercent = totalInvested > 0 ? (netGain / totalInvested) * 100 : 0;
    const isPositive = netGain >= 0;

    return {
      totalCurrent,
      totalInvested,
      totalMonthlySip,
      activeSipCount,
      netGain,
      returnPercent,
      isPositive,
      holdingsCount: displayInvestments.length,
      activeCount: displayInvestments.length - doneCount,
      doneCount,
      booked,
    };
  }, [displayInvestments]);

  // Platforms list for filtering: the same names the holding cards show, each once whatever its case.
  const platforms = useMemo(() => {
    const byKey = new Map<string, string>();
    displayInvestments.forEach(i => {
      const label = platformLabel(i);
      if (!byKey.has(label.toLowerCase())) byKey.set(label.toLowerCase(), label);
    });
    return ['all', ...byKey.values()];
  }, [displayInvestments]);

  // Filtered investments by query, platform, and status (all / active / completed)
  const filteredInvestments = useMemo(() => {
    let list = displayInvestments;
    if (selectedStatusFilter === 'active') {
      list = list.filter(i => i.status !== 'completed');
    } else if (selectedStatusFilter === 'completed') {
      list = list.filter(i => i.status === 'completed');
    }
    if (selectedPlatformFilter !== 'all') {
      list = list.filter(
        i => platformLabel(i).toLowerCase() === selectedPlatformFilter.toLowerCase()
      );
    }
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      list = list.filter(
        i =>
          i.name?.toLowerCase().includes(q) ||
          platformLabel(i).toLowerCase().includes(q) ||
          i.category?.toLowerCase().includes(q)
      );
    }
    return list;
  }, [displayInvestments, selectedStatusFilter, selectedPlatformFilter, searchQuery]);

  // Active SIP list
  const activeSipsList = useMemo(() => {
    return displayInvestments.filter(i => (Number(i.monthlySip) || 0) > 0);
  }, [displayInvestments]);
  // SIPs still being paid into: not marked done, not a matured RD.
  const runningSips = useMemo(() => activeSipsList.filter(isRunningSip), [activeSipsList]);

  // Toggle investment status between active and completed (all done)
  const handleToggleStatus = (inv: Investment) => {
    const nextStatus: 'active' | 'completed' = inv.status === 'completed' ? 'active' : 'completed';
    if (patch) {
      patch(current => ({
        investments: current.investments.map(i => (i.id === inv.id ? { ...i, status: nextStatus } : i)),
      }));
    }
    Alert.alert(
      nextStatus === 'completed' ? 'Marked done' : 'Active again',
      nextStatus === 'completed'
        ? `"${inv.name}" is marked done. You can make it active again any time.`
        : `"${inv.name}" is active again.`
    );
  };

  // Mark all SIPs done for the month (not ones marked done or matured: nothing is paid into those)
  const handleMarkAllSipsDone = () => {
    const pendingSips = runningSips.filter(s => s.lastPaidMonth !== thisMonth);
    if (pendingSips.length === 0) {
      Alert.alert('All SIPs paid', `Every SIP is already marked paid for ${formatMonthLabel(thisMonth)}.`);
      return;
    }
    pendingSips.forEach(sip => {
      paySip(sip);
    });
    Alert.alert('SIPs marked paid', `Marked ${plural(pendingSips.length, 'SIP')} paid for ${formatMonthLabel(thisMonth)}.`);
  };

  // Category breakdown for Asset Allocation
  const categoryAllocation = useMemo(() => {
    const map: Record<string, number> = {};
    displayInvestments.forEach(i => {
      const cat = i.category || 'Mutual Fund';
      map[cat] = (map[cat] || 0) + heldValue(i);
    });
    const total = portfolioStats.totalCurrent || 1;
    return Object.entries(map)
      .filter(([, value]) => value > 0)
      .sort((a, b) => b[1] - a[1])
      .map(([name, value]) => ({
        name,
        value,
        percent: ((value / total) * 100).toFixed(1),
      }));
  }, [displayInvestments, portfolioStats.totalCurrent]);

  // Top bar: the five biggest kinds in colour, the rest together as "Other".
  const heroSplit = useMemo(() => {
    const top = categoryAllocation.slice(0, ALLOCATION_COLORS.length).map((c, i) => ({ name: c.name, value: c.value, color: ALLOCATION_COLORS[i] }));
    const rest = categoryAllocation.slice(ALLOCATION_COLORS.length).reduce((sum, c) => sum + c.value, 0);
    return rest > 0 ? [...top, { name: 'Other', value: rest, color: 'rgba(255, 255, 255, 0.35)' }] : top;
  }, [categoryAllocation]);

  const sipsPaidThisMonth = runningSips.filter(s => s.lastPaidMonth === thisMonth).length;
  const platformCount = platforms.length - 1;

  // The holding growing fastest, by return on what was put in (a savings box has no return).
  const bestHolding = useMemo(() => {
    let best: { name: string; pct: number } | null = null;
    for (const inv of displayInvestments) {
      if (isSavingsBox(inv) || isLic(inv) || isDone(inv)) continue;
      const invested = Number(inv.totalInvested) || 0;
      const current = Number(inv.currentValue) || 0;
      if (invested <= 0 || current <= 0) continue;
      const pct = ((current - invested) / invested) * 100;
      if (!best || pct > best.pct) best = { name: inv.name || 'Holding', pct };
    }
    return best;
  }, [displayInvestments]);

  // Growth tab: what the holdings could be worth. A savings box is cash, so it is left out;
  // an FD, RD or PPF grows at its own rate, the rest at 12%. Today's value compounds yearly,
  // a running SIP monthly (paid at the start of the month), as common SIP calculators do.
  const growthHoldings = useMemo(() => displayInvestments.filter(inv => !isSavingsBox(inv) && !isDone(inv)), [displayInvestments]);
  const projection = (years: number) => {
    const months = years * 12;
    let value = 0;
    let putIn = 0;
    for (const inv of growthHoldings) {
      const deposit = inv.category === FD_CATEGORY || inv.category === RD_CATEGORY || inv.category === PPF_CATEGORY;
      // An LIC endowment policy returns roughly 5% a year.
      const rate = isLic(inv) ? 0.05 : deposit && Number(inv.interestRate) > 0 ? Number(inv.interestRate) / 100 : GROWTH_RATE;
      const r = rate / 12;
      const current = Number(inv.currentValue) || 0;
      const sip = isRunningSip(inv) ? Number(inv.monthlySip) || 0 : 0;
      value += current * Math.pow(1 + rate, years) + (sip > 0 ? sip * ((Math.pow(1 + r, months) - 1) / r) * (1 + r) : 0);
      putIn += current + sip * months;
    }
    return { value, gain: value - putIn };
  };

  // Platform breakdown for Asset Allocation
  const platformAllocation = useMemo(() => {
    const map: Record<string, number> = {};
    displayInvestments.forEach(i => {
      const plat = platformLabel(i);
      map[plat] = (map[plat] || 0) + heldValue(i);
    });
    const total = portfolioStats.totalCurrent || 1;
    return Object.entries(map)
      .filter(([, value]) => value > 0)
      .sort((a, b) => b[1] - a[1])
      .map(([name, value]) => ({
        name,
        value,
        percent: ((value / total) * 100).toFixed(1),
      }));
  }, [displayInvestments, portfolioStats.totalCurrent]);

  // Asset Theme Color helper
  const getAssetColorTheme = (category?: string, platform?: string, name?: string) => {
    const text = `${category || ''} ${platform || ''} ${name || ''}`.toLowerCase();
    if (category === FD_CATEGORY || category === RD_CATEGORY) {
      return { bg: '#2563eb', lightBg: theme.dark ? '#1e1b4b' : '#dbeafe', color: '#3b82f6', emoji: '🏦' };
    }
    if (category === PPF_CATEGORY) {
      return { bg: '#0d9488', lightBg: theme.dark ? '#042f2e' : '#ccfbf1', color: '#14b8a6', emoji: '🛡️' };
    }
    if (category === LIC_CATEGORY) {
      return { bg: '#4f46e5', lightBg: theme.dark ? '#1e1b4b' : '#e0e7ff', color: '#6366f1', emoji: '☂️' };
    }
    if (category === SAVINGS_BOX_CATEGORY) {
      return { bg: '#db2777', lightBg: theme.dark ? '#500724' : '#fce7f3', color: '#ec4899', emoji: '🐷' };
    }
    if (text.includes('hospital') || text.includes('pharma') || text.includes('health')) {
      return { bg: '#0891b2', lightBg: theme.dark ? '#083344' : '#cffafe', color: '#06b6d4', emoji: '🏥' };
    }
    if (text.includes('ipo')) {
      return { bg: '#0284c7', lightBg: theme.dark ? '#082f49' : '#e0f2fe', color: '#0284c7', emoji: '🚀' };
    }
    if (text.includes('f&o') || text.includes('option') || text.includes('deriv') || text.includes('trading')) {
      return { bg: '#d97706', lightBg: theme.dark ? '#451a03' : '#fef3c7', color: '#f59e0b', emoji: '⚡' };
    }
    if (text.includes('bluechip') || text.includes('tata') || text.includes('hdfc') || text.includes('sbi')) {
      return { bg: '#2563eb', lightBg: theme.dark ? '#1e1b4b' : '#dbeafe', color: '#3b82f6', emoji: '💎' };
    }
    if (text.includes('mutual') || text.includes('mf') || text.includes('fund') || text.includes('index')) {
      return { bg: '#7c3aed', lightBg: theme.dark ? '#2e1065' : '#ede9fe', color: '#8b5cf6', emoji: '📊' };
    }
    if (text.includes('equity') || text.includes('stock')) {
      return { bg: '#059669', lightBg: theme.dark ? '#064e3b' : '#d1fae5', color: '#10b981', emoji: '📈' };
    }
    if (text.includes('crypto') || text.includes('gold') || text.includes('silver')) {
      return { bg: '#ca8a04', lightBg: theme.dark ? '#422006' : '#fef9c3', color: '#eab308', emoji: '🪙' };
    }
    return { bg: '#059669', lightBg: theme.dark ? '#064e3b' : '#d1fae5', color: '#10b981', emoji: '💼' };
  };

  // Handlers for Add / Edit Modal
  const openAddModal = () => {
    setEditingInvId(null);
    setInvForm({
      name: '',
      platform: 'Groww',
      category: 'Mutual Fund',
      type: 'SIP',
      status: 'active',
      currentValue: '',
      totalInvested: '',
      monthlySip: '',
      notes: '',
      deductNow: true,
      interestRate: '',
      tenureMonths: '',
      targetAmount: '',
      premium: '',
      premiumEvery: 12,
      sumAssured: '',
      startDate: '',
      premiumsFrom: '',
      addMissing: false,
    });
    setAddModalVisible(true);
  };

  const openEditModal = (inv: Investment) => {
    setEditingInvId(inv.id);
    setInvForm({
      name: inv.name || '',
      // Keep it as saved: "Groww" here would quietly move a holding with no platform to Groww on save.
      platform: inv.platform || '',
      category: inv.category || 'Mutual Fund',
      type: inv.type || 'SIP',
      status: (inv.status as 'active' | 'completed') || 'active',
      currentValue: inv.currentValue?.toString() || '',
      totalInvested: inv.totalInvested?.toString() || '',
      monthlySip: inv.monthlySip?.toString() || '',
      notes: '',
      deductNow: false,
      interestRate: inv.interestRate ? String(inv.interestRate) : '',
      tenureMonths: inv.tenureMonths ? String(inv.tenureMonths) : '',
      targetAmount: inv.targetAmount ? String(inv.targetAmount) : '',
      premium: inv.premium ? String(inv.premium) : '',
      premiumEvery: inv.premiumEvery || 12,
      sumAssured: inv.sumAssured ? String(inv.sumAssured) : '',
      startDate: inv.startDate || '',
      premiumsFrom: inv.premiumsFrom || '',
      addMissing: false,
    });
    setAddModalVisible(true);
  };

  const handleSaveInvestment = () => {
    if (!invForm.name.trim()) {
      Alert.alert('Asset Name Required', 'Please enter the name of the stock, fund or asset.');
      return;
    }
    const sipVal = parseFloat(invForm.monthlySip) || 0;
    const rateVal = isFD || isRD ? parseFloat(invForm.interestRate) || 0 : 0;
    const tenureVal = isFD || isRD ? Math.round(parseFloat(invForm.tenureMonths) || 0) : 0;
    // An RD's first deposit is the monthly amount when nothing else is entered; FD value starts at
    // the amount deposited.
    const invVal = parseFloat(invForm.totalInvested) || parseFloat(invForm.currentValue) || (isRD ? sipVal : 0);
    const curVal = parseFloat(invForm.currentValue) || invVal;

    const targetVal = isBox ? parseFloat(invForm.targetAmount) || 0 : 0;
    if (isBox && editingInvId && patch) {
      // A box's amount changes only through Add money / Take out (each is an entry); edit name and target.
      patch(current => ({ investments: current.investments.map(i =>
        i.id === editingInvId ? { ...i, name: invForm.name.trim(), targetAmount: targetVal || undefined, status: invForm.status || 'active' } : i) }));
      setAddModalVisible(false);
      return;
    }
    if (isBox && typeof addInvestment === 'function') {
      addInvestment({
        name: invForm.name.trim(),
        platform: 'Home',
        category: SAVINGS_BOX_CATEGORY,
        type: 'Savings',
        status: 'active',
        currentValue: invVal,
        totalInvested: invVal,
        monthlySip: 0,
        deductNow: invForm.deductNow,
        ...(targetVal ? { targetAmount: targetVal } : {}),
      });
      setAddModalVisible(false);
      return;
    }

    if (isLicForm) {
      const premiumVal = parseFloat(invForm.premium) || 0;
      if (!premiumVal) {
        Alert.alert('Premium needed', 'Enter the premium you pay for this policy.');
        return;
      }
      const sumVal = parseFloat(invForm.sumAssured) || 0;
      const paidVal = parseFloat(invForm.totalInvested) || 0;
      // Done: what came back at maturity or surrender, so the card shows the profit.
      const receivedVal = invForm.status === 'completed' ? parseFloat(invForm.currentValue) || 0 : 0;
      const valueNow = receivedVal > 0 ? receivedVal : paidVal;
      const lic = {
        name: invForm.name.trim(),
        platform: invForm.platform.trim() || 'LIC',
        category: LIC_CATEGORY,
        type: 'Premium',
        status: invForm.status || 'active',
        monthlySip: 0,
        premium: premiumVal,
        premiumEvery: invForm.premiumEvery || 12,
        sumAssured: sumVal || undefined,
        interestRate: undefined,
        tenureMonths: undefined,
      };
      if (editingInvId && patch) {
        const updated = (i: Investment): Investment => ({
          ...i, ...lic,
          startDate: invForm.startDate || i.startDate,
          premiumsFrom: invForm.premiumsFrom || undefined,
          totalInvested: paidVal,
          currentValue: valueNow,
        });
        const today = localDateISO();
        const editing = state.investments.find(i => i.id === editingInvId);
        // Worked out on what is on screen for the message; the save works on the latest data.
        const preview = invForm.addMissing && editing ? missingPremiumEntries(updated(editing), state.transactions, today, k => String(k)) : [];
        const save = () => {
          const stamp = Date.now();
          patch(current => {
            const inv = current.investments.find(i => i.id === editingInvId);
            if (!inv) return {};
            const next = updated(inv);
            const entries = invForm.addMissing ? missingPremiumEntries(next, current.transactions, today, k => `${stamp}-lic-${k}`) : [];
            const lastMonth = entries.length ? entries[entries.length - 1].date.slice(0, 7) : '';
            if (lastMonth > (next.lastPaidMonth || '')) next.lastPaidMonth = lastMonth;
            return {
              investments: current.investments.map(i => (i.id === editingInvId ? next : i)),
              ...(entries.length ? { transactions: [...entries, ...current.transactions] } : {}),
            };
          });
          if (preview.length) {
            showToast({ title: 'Premiums added', message: `${plural(preview.length, 'LIC premium')} added to Daily Hisab`, type: 'success' });
          }
          setAddModalVisible(false);
        };
        if (preview.length) {
          const first = formatMonthLabel(preview[0].date.slice(0, 7));
          const last = formatMonthLabel(preview[preview.length - 1].date.slice(0, 7));
          Alert.alert(
            `Add ${plural(preview.length, 'premium')} to Daily Hisab?`,
            `${money(preview.length * premiumVal, state.currency)} (${preview.length > 1 ? `${first} to ${last}` : first}) will show as investments in those months. Only a premium due this month comes out of your balance.`,
            [{ text: 'Cancel', style: 'cancel' }, { text: 'Add', onPress: save }],
          );
        } else {
          save();
        }
        return;
      }
      if (typeof addInvestment === 'function') {
        addInvestment({
          ...lic,
          ...(invForm.startDate ? { startDate: invForm.startDate } : {}),
          ...(invForm.premiumsFrom ? { premiumsFrom: invForm.premiumsFrom } : {}),
          totalInvested: paidVal, currentValue: valueNow, deductNow: invForm.deductNow,
        });
      }
      setAddModalVisible(false);
      return;
    }

    if (editingInvId && patch) {
      patch(current => ({ investments: current.investments.map(i =>
        i.id === editingInvId
          ? {
              ...i,
              name: invForm.name.trim(),
              platform: invForm.platform,
              category: invForm.category,
              type: invForm.type,
              status: invForm.status || 'active',
              currentValue: curVal,
              totalInvested: invVal,
              monthlySip: sipVal,
              interestRate: rateVal || undefined,
              tenureMonths: tenureVal || undefined,
            }
          : i
      ) }));
      setAddModalVisible(false);
      return;
    }

    if (typeof addInvestment === 'function') {
      addInvestment({
        name: invForm.name.trim(),
        platform: invForm.platform,
        category: invForm.category,
        type: invForm.type,
        status: invForm.status || 'active',
        currentValue: curVal,
        totalInvested: invVal,
        monthlySip: sipVal,
        deductNow: invForm.deductNow,
        interestRate: rateVal || undefined,
        tenureMonths: tenureVal || undefined,
      });
    }

    setAddModalVisible(false);
  };

  // The app asks before deleting, including whether to remove its entries in Daily Hisab.
  const handleDeleteInvestment = (inv: Investment) => removeInvestment(inv.id);

  const handlePaySipAction = (inv: Investment) => {
    paySip(inv);
  };

  return (
    <View style={styles.container}>
      {boxPrompt && addToBox && takeFromBox ? (
        <AmountPromptModal
          title={boxPrompt.mode === 'add' ? `Add money to ${boxPrompt.inv.name}` : `Take out of ${boxPrompt.inv.name}`}
          message={boxPrompt.mode === 'add'
            ? 'It comes out of your balance and goes into the box.'
            : `Goes back into your balance. Inside now: ${money(boxPrompt.inv.currentValue || 0, state.currency)}.`}
          confirmLabel={boxPrompt.mode === 'add' ? 'Add to box' : 'Take out'}
          max={boxPrompt.mode === 'take' ? boxPrompt.inv.currentValue || 0 : undefined}
          onConfirm={amount => (boxPrompt.mode === 'add' ? addToBox(boxPrompt.inv, amount) : takeFromBox(boxPrompt.inv, amount))}
          onClose={() => setBoxPrompt(null)}
        />
      ) : null}
      {addFromLine ? (
        <AiQuickLine
          placeholder="e.g. FD 50000 SBI 7% 1 year"
          examples={['FD 50000 SBI 7% 1 year', 'home savings box 5000 target 50000', 'RD 2000 monthly Post Office 2 years', 'SIP 5000 monthly Axis Bluechip', 'old FD 1 lakh HDFC']}
          onSubmit={addFromLine}
        />
      ) : null}

      {/* 1. PORTFOLIO WEALTH OVERVIEW HERO CARD */}
      <View style={[styles.heroCard, { backgroundColor: theme.hero, borderColor: theme.heroBorder, shadowColor: theme.hero }]}>
        <HeroGlow radius={21} accent="#38bdf8" />
        {/* Top Tag Row */}
        <View style={styles.heroTopRow}>
          <View style={styles.heroBadge}>
            <Text style={styles.heroBadgeText}>YOUR PORTFOLIO</Text>
          </View>
          <View
            style={[
              styles.heroStatusPill,
              { backgroundColor: portfolioStats.totalInvested <= 0 ? 'rgba(255, 255, 255, 0.16)' : portfolioStats.isPositive ? 'rgba(34, 197, 94, 0.2)' : 'rgba(239, 68, 68, 0.2)' },
            ]}
          >
            <Text
              style={[
                styles.heroStatusText,
                { color: portfolioStats.totalInvested <= 0 ? 'rgba(255, 255, 255, 0.9)' : portfolioStats.isPositive ? '#4ade80' : '#f87171' },
              ]}
            >
              {portfolioStats.totalInvested <= 0 ? 'No holdings yet' : portfolioStats.netGain === 0 ? '● Break-even' : portfolioStats.isPositive ? '▲ In profit' : '▼ In loss'}
            </Text>
          </View>
        </View>

        {/* Big Net Worth Amount */}
        <Text style={styles.heroAmountLabel}>Current value</Text>
        <View style={styles.heroAmountRow}>
          <Text style={styles.heroAmount} numberOfLines={1} adjustsFontSizeToFit>
            {money(portfolioStats.totalCurrent, state.currency)}
          </Text>
          {portfolioStats.totalInvested > 0 ? (
          <View
            style={[
              styles.gainBadge,
              { backgroundColor: portfolioStats.isPositive ? '#dcfce7' : '#fee2e2' },
            ]}
          >
            <AppIcon
              name={portfolioStats.isPositive ? 'arrow-up' : 'arrow-down'}
              size={11}
              color={portfolioStats.isPositive ? theme.success : '#b91c1c'}
            />
            <Text
              style={[
                styles.gainBadgeText,
                { color: portfolioStats.isPositive ? theme.success : '#b91c1c' },
              ]}
            >
              {portfolioStats.isPositive ? '+' : ''}
              {portfolioStats.returnPercent.toFixed(2)}%
            </Text>
          </View>
          ) : null}
        </View>

        {/* 3 Metrics Strip */}
        <View style={styles.heroMetricsStrip}>
          <View style={styles.heroMetricCol}>
            <Text style={styles.heroMetricLabel}>Invested</Text>
            <Text style={styles.heroMetricVal}>
              {money(portfolioStats.totalInvested, state.currency)}
            </Text>
          </View>
          <View style={styles.heroMetricDivider} />
          <View style={styles.heroMetricCol}>
            <Text style={styles.heroMetricLabel}>Returns</Text>
            <Text
              style={[
                styles.heroMetricVal,
                { color: portfolioStats.isPositive ? '#4ade80' : '#f87171' },
              ]}
            >
              {portfolioStats.isPositive ? '+' : ''}
              {money(portfolioStats.netGain, state.currency)}
            </Text>
          </View>
          <View style={styles.heroMetricDivider} />
          <View style={styles.heroMetricCol}>
            <Text style={styles.heroMetricLabel}>Monthly SIP</Text>
            <Text style={styles.heroMetricVal}>
              {money(portfolioStats.totalMonthlySip, state.currency)}
            </Text>
          </View>
        </View>

        {/* Done holdings: taken out, so only the profit they made is shown */}
        {portfolioStats.doneCount > 0 && Math.round(portfolioStats.booked) !== 0 ? (
          <Text style={styles.heroBookedLine}>
            {portfolioStats.booked > 0 ? 'Profit booked' : 'Loss booked'} {portfolioStats.booked > 0 ? '+' : '−'}{money(Math.abs(portfolioStats.booked), state.currency)} from {plural(portfolioStats.doneCount, 'done holding')}
          </Text>
        ) : null}

        {/* What the money is in: the real split by kind, biggest first */}
        {heroSplit.length > 0 ? (
          <View style={styles.splitBox} accessible accessibilityLabel={`Split: ${heroSplit.map(p => `${p.name} ${sharePercent(p.value, portfolioStats.totalCurrent)}`).join(', ')}`}>
            <View style={styles.allocationBarTrack}>
              {heroSplit.map(part => (
                <View key={part.name} style={[styles.allocationSegment, { flex: part.value, backgroundColor: part.color }]} />
              ))}
            </View>
            <View style={styles.splitLegend}>
              {heroSplit.map(part => (
                <View key={part.name} style={styles.splitLegendItem}>
                  <View style={[styles.splitDot, { backgroundColor: part.color }]} />
                  <Text style={styles.splitLegendText} numberOfLines={1}>
                    {part.name} {sharePercent(part.value, portfolioStats.totalCurrent)}
                  </Text>
                </View>
              ))}
            </View>
          </View>
        ) : null}
      </View>

      {/* 2. KEY NUMBERS */}
      <StatStrip
        items={[
          {
            label: 'Holdings',
            value: String(portfolioStats.activeCount),
            sub: portfolioStats.doneCount > 0
              ? `+ ${portfolioStats.doneCount} done`
              : platformCount > 0 ? `on ${plural(platformCount, 'platform')}` : 'None yet',
            icon: 'invest',
            tint: theme.accent,
          },
          {
            label: 'SIPs paid',
            value: runningSips.length > 0 ? `${sipsPaidThisMonth}/${runningSips.length}` : '0',
            sub:
              runningSips.length === 0
                ? 'No SIPs running'
                : sipsPaidThisMonth >= runningSips.length
                  ? 'All paid'
                  : `${runningSips.length - sipsPaidThisMonth} due this month`,
            icon: 'calendar',
          },
          {
            label: 'Best return',
            value: bestHolding ? `${bestHolding.pct >= 0 ? '+' : ''}${bestHolding.pct.toFixed(1)}%` : '–',
            sub: bestHolding ? bestHolding.name : 'No returns yet',
            icon: bestHolding && bestHolding.pct < 0 ? 'arrow-down' : 'arrow-up',
            tint: !bestHolding ? theme.subtle : bestHolding.pct < 0 ? theme.danger : theme.success,
            valueColor: bestHolding ? (bestHolding.pct < 0 ? theme.danger : theme.success) : undefined,
          },
        ]}
      />

      {looseLic.length > 0 && patch ? (
        <View style={[styles.licFoundCard, { backgroundColor: theme.primarySoft, borderColor: theme.primary }]}>
          <Text style={styles.licFoundEmoji}>☂️</Text>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={[styles.licFoundTitle, { color: theme.text }]}>LIC payments in Daily Hisab</Text>
            <Text style={[styles.licFoundSub, { color: theme.muted }]}>
              {plural(looseLic.length, 'payment')} · {money(looseLicTotal, state.currency)} saved as expenses. Add them here as an LIC policy.
            </Text>
          </View>
          <TouchableOpacity
            onPress={handleAdoptLic}
            style={[styles.licFoundBtn, { backgroundColor: theme.primary }]}
            activeOpacity={0.85}
            accessibilityRole="button"
            accessibilityLabel="Add LIC payments to Investments"
          >
            <Text style={styles.licFoundBtnText}>Add</Text>
          </TouchableOpacity>
        </View>
      ) : null}

      {/* 3. SECTION CONTROL HEADER & SUB-TABS */}
      <View
        style={[
          styles.controlCard,
          {
            backgroundColor: theme.surface,
            borderColor: theme.borderSoft || theme.border,
          },
        ]}
      >
        {/* Top Row: Title + Add Asset Button */}
        <View style={styles.sectionHeaderRow}>
          <View>
            <Text style={[styles.sectionHeading, { color: theme.text }]}>Your investments</Text>
            <Text style={[styles.sectionSubHeading, { color: theme.subtle }]}>Search, filter and update each one</Text>
          </View>
          <TouchableOpacity
            onPress={openAddModal}
            style={[styles.addNewAssetBtn, { backgroundColor: theme.primary }]}
            activeOpacity={0.85}
          >
            <AppIcon name="plus" size={13} color="#ffffff" />
            <Text style={styles.addNewAssetBtnText}>Add Asset</Text>
          </TouchableOpacity>
        </View>

        {/* 4 Segmented Navigation Pills */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.subTabsScrollContent}
          keyboardShouldPersistTaps="always"
        >
          {[
            { key: 'holdings', label: `Holdings (${portfolioStats.holdingsCount})` },
            { key: 'sips', label: `SIPs (${activeSipsList.length})` },
            { key: 'allocation', label: 'Allocation' },
            { key: 'analytics', label: 'Growth' },
          ].map(tab => {
            const active = activeSubTab === tab.key;
            return (
              <TouchableOpacity
                key={tab.key}
                onPress={() => setActiveSubTab(tab.key as any)}
                style={[
                  styles.subTabPill,
                  active
                    ? { backgroundColor: theme.primary }
                    : { backgroundColor: theme.surfaceAlt || 'rgba(148, 163, 184, 0.1)', borderColor: theme.borderSoft || theme.border, borderWidth: 1 },
                ]}
                activeOpacity={0.75}
              >
                <Text
                  style={[
                    styles.subTabPillText,
                    { color: active ? '#ffffff' : theme.text, fontWeight: active ? '800' : '600' },
                  ]}
                >
                  {tab.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {/* Search Bar & Platform Filters: only the Holdings list uses them */}
        {activeSubTab === 'holdings' && (
          <View style={styles.searchAndPlatformFilterBox}>
            <View
              style={[
                styles.searchBarBox,
                {
                  backgroundColor: theme.surfaceAlt || 'rgba(148, 163, 184, 0.08)',
                  borderColor: theme.borderSoft || theme.border,
                },
              ]}
            >
              <AppIcon name="search" size={15} color={theme.subtle} />
              <TextInput
                style={[styles.searchInputText, { color: theme.text }]}
                placeholder="Search stock, fund, platform..."
                placeholderTextColor={theme.subtle}
                value={searchQuery}
                onChangeText={setSearchQuery}
                clearButtonMode="while-editing"
              />
              {searchQuery.length > 0 && (
                <TouchableOpacity onPress={() => setSearchQuery('')}>
                  <AppIcon name="close" size={13} color={theme.subtle} />
                </TouchableOpacity>
              )}
            </View>

            {/* Status Filter Horizontal Chips (All / Active / Done) */}
            <View style={styles.statusChipsRow}>
              {[
                { key: 'all', label: `All (${displayInvestments.length})` },
                { key: 'active', label: `Active (${displayInvestments.filter(i => i.status !== 'completed').length})` },
                { key: 'completed', label: `Done (${displayInvestments.filter(i => i.status === 'completed').length})` },
              ].map(st => {
                const isSelected = selectedStatusFilter === st.key;
                return (
                  <TouchableOpacity
                    key={st.key}
                    onPress={() => setSelectedStatusFilter(st.key as any)}
                    style={[
                      styles.statusChip,
                      isSelected
                        ? { backgroundColor: st.key === 'completed' ? theme.success : theme.primary, borderColor: st.key === 'completed' ? theme.success : theme.primary }
                        : { backgroundColor: theme.surfaceAlt || 'rgba(148, 163, 184, 0.08)', borderColor: theme.borderSoft || theme.border },
                    ]}
                    activeOpacity={0.7}
                  >
                    <Text
                      style={[
                        styles.statusChipText,
                        { color: isSelected ? '#ffffff' : theme.subtle, fontWeight: isSelected ? '800' : '600' },
                      ]}
                    >
                      {st.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* Platform Filter Horizontal Chips */}
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.platformChipsScroll}
              keyboardShouldPersistTaps="always"
            >
              {platforms.map(plat => {
                const isSelected = selectedPlatformFilter === plat;
                return (
                  <TouchableOpacity
                    key={plat}
                    onPress={() => setSelectedPlatformFilter(plat)}
                    style={[
                      styles.platformChip,
                      isSelected
                        ? { backgroundColor: theme.primary }
                        : { backgroundColor: theme.surfaceAlt || 'rgba(148, 163, 184, 0.08)', borderColor: theme.borderSoft || theme.border, borderWidth: 1 },
                    ]}
                    activeOpacity={0.7}
                  >
                    <Text
                      style={[
                        styles.platformChipText,
                        { color: isSelected ? '#ffffff' : theme.subtle, fontWeight: isSelected ? '800' : '600' },
                      ]}
                    >
                      {plat === 'all' ? 'All platforms' : plat}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>
        )}
      </View>

      {/* Lists draw a frame after the page opens, so opening it is instant. */}
      <Deferred minHeight={320}>
      {/* 4. TAB CONTENT 1: HOLDINGS LIST */}
      <HoldingsTab activeSubTab={activeSubTab} filteredInvestments={filteredInvestments} theme={theme} searchQuery={searchQuery} openAddModal={openAddModal} getAssetColorTheme={getAssetColorTheme} state={state} addToBox={addToBox} takeFromBox={takeFromBox} setBoxPrompt={setBoxPrompt} handleToggleStatus={handleToggleStatus} handlePaySipAction={handlePaySipAction} openEditModal={openEditModal} handleDeleteInvestment={handleDeleteInvestment} thisMonth={thisMonth} />

      {/* 5. TAB CONTENT 2: SIPs TRACKER */}
      <SipsTab activeSubTab={activeSubTab} theme={theme} portfolioStats={portfolioStats} state={state} handleMarkAllSipsDone={handleMarkAllSipsDone} activeSipsList={activeSipsList} runningSips={runningSips} openAddModal={openAddModal} thisMonth={thisMonth} handlePaySipAction={handlePaySipAction} handleToggleStatus={handleToggleStatus} />

      {/* 6. TAB CONTENT 3: ASSET ALLOCATION */}
      {activeSubTab === 'allocation' && (
        <View style={styles.listContainer}>
          {categoryAllocation.length === 0 ? (
            <View style={[styles.allocationCard, { backgroundColor: theme.surface, borderColor: theme.borderSoft || theme.border }]}>
              <Text style={[styles.allocationCardTitle, { color: theme.text }]}>Nothing to split yet</Text>
              <Text style={[styles.allocationCardSub, { color: theme.subtle }]}>
                Add an investment with its current value to see where your money is.
              </Text>
            </View>
          ) : (
            <>
              {[
                { title: 'By type', sub: 'Share of current value by kind of investment', rows: categoryAllocation, colored: true },
                { title: 'By platform', sub: 'Where each holding is kept', rows: platformAllocation, colored: false },
              ].map(section => (
                <View
                  key={section.title}
                  style={[styles.allocationCard, { backgroundColor: theme.surface, borderColor: theme.borderSoft || theme.border }]}
                >
                  <View style={styles.allocationCardHeader}>
                    <Text style={[styles.allocationCardTitle, { color: theme.text }]}>{section.title}</Text>
                    <Text style={[styles.allocationCardSub, { color: theme.subtle }]}>{section.sub}</Text>
                  </View>
                  <View style={styles.allocationBarsList}>
                    {section.rows.map((row, i) => {
                      const color = section.colored ? ALLOCATION_COLORS[i] || theme.subtle : theme.accent;
                      return (
                        <View key={row.name} style={styles.allocationRow}>
                          <View style={styles.allocationRowTop}>
                            <View style={styles.allocationNameWrap}>
                              {section.colored ? <View style={[styles.splitDot, { backgroundColor: color }]} /> : null}
                              <Text style={[styles.allocationName, { color: theme.text }]} numberOfLines={1}>
                                {row.name}
                              </Text>
                            </View>
                            <Text style={[styles.allocationVal, { color: theme.muted }]}>
                              {money(row.value, state.currency)} · {sharePercent(row.value, portfolioStats.totalCurrent)}
                            </Text>
                          </View>
                          <View style={[styles.allocationProgressTrack, { backgroundColor: theme.surfaceAlt }]}>
                            <View
                              style={[
                                styles.allocationProgressBar,
                                { width: `${Math.min(100, Math.max(4, parseFloat(row.percent)))}%`, backgroundColor: color },
                              ]}
                            />
                          </View>
                        </View>
                      );
                    })}
                  </View>
                </View>
              ))}
            </>
          )}
        </View>
      )}

      {/* 7. TAB CONTENT 4: WHAT IT COULD GROW TO */}
      {activeSubTab === 'analytics' && (
        <View style={styles.listContainer}>
          <View style={[styles.analyticsCard, { backgroundColor: theme.surface, borderColor: theme.borderSoft || theme.border }]}>
            <View>
              <Text style={[styles.analyticsTitle, { color: theme.text }]}>If you keep investing</Text>
              <Text style={[styles.analyticsSub, { color: theme.subtle }]}>
                {portfolioStats.totalMonthlySip > 0 ? `With ${money(portfolioStats.totalMonthlySip, state.currency)} a month in SIPs. ` : ''}
                Funds at {GROWTH_RATE * 100}% a year, deposits at their own rate. Real returns go up and down.
              </Text>
            </View>
            {growthHoldings.length === 0 ? (
              <Text style={[styles.analyticsSub, { color: theme.muted }]}>
                {displayInvestments.length > 0
                  ? 'Savings boxes are cash, so they stay as they are. Add a fund, FD or SIP to see what it could grow to.'
                  : 'Add an investment or a SIP to see what it could grow to.'}
              </Text>
            ) : (
              <View style={styles.projectionsGrid}>
                {[1, 3, 5].map(years => {
                  const p = projection(years);
                  const highlight = years === 5;
                  return (
                    <View
                      key={years}
                      style={[styles.projectionBox, { backgroundColor: highlight ? theme.successSoft : theme.surfaceAlt }]}
                      accessible
                      accessibilityLabel={`In ${plural(years, 'year')}: about ${money(p.value, state.currency)}, ${money(p.gain, state.currency)} of it growth`}
                    >
                      <Text style={[styles.projectionYear, { color: highlight ? theme.success : theme.muted }]}>
                        {plural(years, 'year')}
                      </Text>
                      <Text style={[styles.projectionAmount, { color: theme.text }]} numberOfLines={1} adjustsFontSizeToFit>
                        {money(p.value, state.currency)}
                      </Text>
                      <Text style={[styles.projectionGain, { color: theme.success }]} numberOfLines={1} adjustsFontSizeToFit>
                        +{money(p.gain, state.currency)} growth
                      </Text>
                    </View>
                  );
                })}
              </View>
            )}
          </View>
        </View>
      )}

      </Deferred>
      {/* 8. ADD / EDIT INVESTMENT MODAL BOTTOM SHEET */}
      <InvestmentFormModal addModalVisible={addModalVisible} setAddModalVisible={setAddModalVisible} sheetBottomPadding={sheetBottomPadding} theme={theme} editingInvId={editingInvId} invForm={invForm} pickCategory={pickCategory} setInvForm={setInvForm} isBox={isBox} isFD={isFD} isRD={isRD} isLic={isLicForm} state={state} handleSaveInvestment={handleSaveInvestment} />
    </View>
  );
});
