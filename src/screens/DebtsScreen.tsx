import { Deferred } from '../components/Deferred';
import { simpleInterest } from '../utils/loanMath';
import React, { useMemo, useState } from 'react';
import {
  Alert,
  Modal,
  Pressable,
  ScrollView,
  View,
} from 'react-native';
import { Text, TextInput } from '../components/AppText';
import { TouchableOpacity } from '../components/Touchable';
import { KeyboardAvoidingView } from '../components/KeyboardAvoidingView';
import { Button, Field, money } from '../components/UI';
import { DatePickerField } from '../components/DatePickerField';
import { DebtPayment, DebtRecord, HisabState } from '../types';
import { formatRecordDate, localDateISO } from '../utils/date';
import { useAppTheme } from '../theme/appTheme';
import { AiQuickLine } from '../components/AiQuickLine';
import { HeroGlow } from '../components/HeroGlow';
import { StatStrip } from '../components/StatStrip';
import { AppIcon } from '../components/AppIcon';
import { useHisabAction } from '../navigation/HisabAppContext';
import { useSheetBottomPadding } from '../components/useSheetBottomPadding';
import { styles } from './DebtsScreen.styles';
import { DebtFormModal } from './debts/DebtFormModal';
import { plural } from '../utils/fastFormat';
import { groupDebtsByPerson, openOldestFirst, personKey, type PersonDebts } from '../utils/debtEntry';

export const DebtsScreen = React.memo(function DebtsScreen({
  state,
  form,
  setForm,
  addDebt,
  settleDebt,
  updateDebt,
  removeDebtPayment,
  removeDebt,
  addFromLine,
}: {
  state: HisabState;
  form: any;
  setForm: (form: any) => void;
  addDebt: (payload?: {
    personName: string;
    type?: 'lent' | 'borrowed';
    amount: number | string;
    dueDate?: string;
    notes?: string;
  }) => void;
  settleDebt: (ids: string | string[], amount: number, details?: { date?: string; note?: string }) => void;
  updateDebt: (id: string, changes: { personName?: string; amount?: number | string; type?: 'lent' | 'borrowed'; dueDate?: string; notes?: string }) => void;
  removeDebtPayment: (debtId: string, paymentId: string) => void;
  removeDebt: (id: string) => void;
  /** "Add with AI": one typed line; resolves to an error to show, or null when saved. */
  addFromLine?: (text: string) => Promise<string | null>;
}) {
  const theme = useAppTheme();
  const sheetBottomPadding = useSheetBottomPadding();
  const setActiveModalOpen = useHisabAction('setActiveModalOpen');
  const [addModalVisible, setAddModalVisible] = useState(false);
  // null = adding a new record; otherwise the record being edited
  const [editingId, setEditingId] = useState<string | null>(null);
  // A repayment from (or to) one person: their open records of that kind, oldest first.
  const [paymentDebt, setPaymentDebt] = useState<{ name: string; type: 'lent' | 'borrowed'; records: DebtRecord[] } | null>(null);
  const [paymentForm, setPaymentForm] = useState({ amount: '', date: localDateISO(), note: '' });
  // The person whose udhar list is open.
  const [expandedKey, setExpandedKey] = useState<string | null>(null);

  React.useEffect(() => {
    setActiveModalOpen(addModalVisible || !!paymentDebt);
    return () => {
      setActiveModalOpen(false);
    };
  }, [addModalVisible, paymentDebt, setActiveModalOpen]);

  const [activeSubTab, setActiveSubTab] = useState<'all' | 'receive' | 'pay' | 'settled'>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Local state form for adding/editing debts
  const [debtForm, setDebtForm] = useState({
    personName: '',
    type: 'lent' as 'lent' | 'borrowed',
    amount: '',
    dueDate: 'Anytime',
    notes: '',
    interestRate: '',
  });

  const displayDebts: DebtRecord[] = useMemo(() => {
    return state.debts || [];
  }, [state.debts]);

  // Overall Statistics
  const debtStats = useMemo(() => {
    let totalLent = 0;
    let totalBorrowed = 0;
    let totalSettled = 0;
    let pendingLentCount = 0;
    let pendingBorrowedCount = 0;

    displayDebts.forEach(d => {
      const amt = Number(d.amount) || 0;
      const setld = Number(d.settledAmount) || 0;
      const remaining = Math.max(0, amt - setld);

      if (d.status === 'settled' || remaining === 0) {
        totalSettled += amt;
      } else if (d.type === 'lent') {
        totalLent += remaining;
        pendingLentCount += 1;
      } else {
        totalBorrowed += remaining;
        pendingBorrowedCount += 1;
      }
    });

    const netBalance = totalLent - totalBorrowed;
    // Counted by person: three udhar with Rahul is one person to collect from.
    const people = groupDebtsByPerson(displayDebts);

    return {
      totalLent,
      totalBorrowed,
      totalSettled,
      pendingLentCount: people.filter(p => p.toReceive > 0).length,
      pendingBorrowedCount: people.filter(p => p.toPay > 0).length,
      openRecords: pendingLentCount + pendingBorrowedCount,
      netBalance,
      totalCount: people.length,
    };
  }, [displayDebts]);

  // Filtered debts list
  const filteredDebts = useMemo(() => {
    let list = displayDebts;
    if (activeSubTab === 'receive') {
      list = list.filter(d => d.type === 'lent' && d.status !== 'settled');
    } else if (activeSubTab === 'pay') {
      list = list.filter(d => d.type === 'borrowed' && d.status !== 'settled');
    } else if (activeSubTab === 'settled') {
      list = list.filter(d => d.status === 'settled');
    }

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      list = list.filter(
        d =>
          d.personName?.toLowerCase().includes(q) ||
          d.notes?.toLowerCase().includes(q) ||
          d.amount?.toString().includes(q)
      );
    }
    return list;
  }, [displayDebts, activeSubTab, searchQuery]);

  // Everyone with a saved udhar, latest first, for the name suggestions in the add form.
  const allPeopleNames = useMemo(
    () => groupDebtsByPerson(displayDebts).sort((a, b) => b.lastDate.localeCompare(a.lastDate)).map(p => p.name),
    [displayDebts],
  );

  // One card per person, made from the records the tab and search left.
  const filteredPeople = useMemo(() => groupDebtsByPerson(filteredDebts), [filteredDebts]);

  const openAddModal = (type: 'lent' | 'borrowed' = 'lent', personName = '') => {
    setEditingId(null);
    setDebtForm({
      personName,
      type,
      amount: '',
      dueDate: 'Anytime',
      notes: '',
      interestRate: '',
    });
    setAddModalVisible(true);
  };

  const handleSaveDebt = () => {
    const person = debtForm.personName.trim();
    const amt = Number(debtForm.amount.replace(/[^0-9.]/g, ''));
    if (!person || !amt || isNaN(amt) || amt <= 0) {
      Alert.alert('Missing Details', 'Please enter a valid person name and amount.');
      return;
    }

    const record = { personName: person, type: debtForm.type, amount: amt, dueDate: debtForm.dueDate, notes: debtForm.notes, interestRate: parseFloat(debtForm.interestRate) || 0 };
    if (editingId) updateDebt(editingId, record);
    else addDebt(record);
    setAddModalVisible(false);
    setEditingId(null);
  };

  const openEditModal = (debt: DebtRecord) => {
    setEditingId(debt.id);
    setDebtForm({
      personName: debt.personName,
      type: debt.type,
      amount: String(debt.amount),
      dueDate: debt.dueDate || 'Anytime',
      notes: debt.notes || '',
      interestRate: debt.interestRate ? String(debt.interestRate) : '',
    });
    setAddModalVisible(true);
  };

  /** "latest today", "latest on 5 Dec". */
  const latestLabel = (date: string) => {
    const when = formatRecordDate(date).label;
    return /^(today|yesterday)$/i.test(when) ? `latest ${when.toLowerCase()}` : `latest on ${when}`;
  };

  const recordLeft = (d: DebtRecord) => (d.status === 'settled' ? 0 : Math.max(0, d.amount - (d.settledAmount || 0)));

  /** Opens the repayment sheet for everything still open with this person of that kind. */
  const openPaymentSheet = (person: PersonDebts, type: 'lent' | 'borrowed') => {
    const records = openOldestFirst(displayDebts.filter(d => d.type === type && personKey(d.personName) === person.key));
    const remaining = records.reduce((sum, d) => sum + recordLeft(d), 0);
    if (!records.length) return;
    setPaymentForm({ amount: String(Math.round(remaining * 100) / 100), date: localDateISO(), note: '' });
    setPaymentDebt({ name: person.name, type, records });
  };

  const paymentRemaining = paymentDebt ? paymentDebt.records.reduce((sum, d) => sum + recordLeft(d), 0) : 0;

  const handleSavePayment = () => {
    if (!paymentDebt) return;
    const amt = Number(paymentForm.amount.replace(/[^0-9.]/g, ''));
    if (!amt || amt <= 0) {
      Alert.alert('Enter amount', 'How much was paid?');
      return;
    }
    if (amt > paymentRemaining + 0.001) {
      Alert.alert('Too much', `Only ${money(paymentRemaining, state.currency)} is pending for ${paymentDebt.name}.`);
      return;
    }
    settleDebt(paymentDebt.records.map(d => d.id), amt, { date: paymentForm.date, note: paymentForm.note });
    setPaymentDebt(null);
  };

  const handleRemovePayment = (debt: DebtRecord, payment: DebtPayment) => {
    Alert.alert(
      'Remove this payment?',
      `${money(payment.amount, state.currency)} on ${formatRecordDate(payment.date).label} will be removed and the pending amount goes back up.`,
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Remove', style: 'destructive', onPress: () => removeDebtPayment(debt.id, payment.id) },
      ]
    );
  };

  // The app asks before deleting, including whether to remove the udhar's entries in Daily Hisab.
  const handleDeleteDebtAction = (debt: DebtRecord) => removeDebt(debt.id);

  return (
    <View style={styles.container}>
      {addFromLine ? (
        <AiQuickLine
          placeholder="e.g. lent 2000 to Rahul"
          examples={['lent 2000 to Rahul', 'Amit se 1000 udhar liya', 'Rahul returned 500', 'borrowed 5000 from Dada 2%']}
          onSubmit={addFromLine}
        />
      ) : null}

      {/* 1. UDHAR & DEBTS HERO OVERVIEW CARD */}
      <View style={[styles.heroCard, { backgroundColor: theme.hero, borderColor: theme.heroBorder, shadowColor: theme.hero }]}>
        <HeroGlow radius={21} accent="#34d399" />
        {/* Top Tag Row */}
        <View style={styles.heroTopRow}>
          <View style={styles.heroBadge}>
            <Text style={styles.heroBadgeText}>UDHAR & DUES</Text>
          </View>
          <View
            style={[
              styles.heroStatusPill,
              {
                backgroundColor:
                  debtStats.netBalance === 0 ? 'rgba(255, 255, 255, 0.14)' : debtStats.netBalance > 0 ? 'rgba(34, 197, 94, 0.2)' : 'rgba(239, 68, 68, 0.2)',
              },
            ]}
          >
            <Text
              style={[
                styles.heroStatusText,
                { color: debtStats.netBalance === 0 ? '#e2e8f0' : debtStats.netBalance > 0 ? '#4ade80' : '#f87171' },
              ]}
            >
              {debtStats.netBalance === 0 ? '✓ All settled' : debtStats.netBalance > 0 ? '▲ To receive' : '▼ To pay'}
            </Text>
          </View>
        </View>

        {/* Net Balance Amount */}
        <View style={styles.heroAmountRow}>
          <Text style={styles.heroAmount} numberOfLines={1}>
            {money(Math.abs(debtStats.netBalance), state.currency)}
          </Text>
          <Text style={styles.heroNetStatusSub}>
            {debtStats.netBalance === 0 ? 'Nothing to settle' : debtStats.netBalance > 0 ? 'You are owed' : 'You owe others'}
          </Text>
        </View>
      </View>

      {/* 2. KEY NUMBERS: what makes up the net figure above */}
      <StatStrip
        items={[
          { label: 'To receive', value: money(debtStats.totalLent, state.currency), sub: plural(debtStats.pendingLentCount, 'person', 'people'), icon: 'arrow-up', tint: theme.success, valueColor: theme.success },
          { label: 'To pay', value: money(debtStats.totalBorrowed, state.currency), sub: plural(debtStats.pendingBorrowedCount, 'person', 'people'), icon: 'arrow-down', tint: theme.danger, valueColor: theme.danger },
          { label: 'Settled', value: money(debtStats.totalSettled, state.currency), sub: 'All time', icon: 'check' },
        ]}
      />

      {/* 3. SECTION CONTROL & SUBTABS */}
      <View
        style={[
          styles.controlCard,
          {
            backgroundColor: theme.surface,
            borderColor: theme.borderSoft || theme.border,
          },
        ]}
      >
        <View style={styles.sectionHeaderRow}>
          <View>
            <Text style={[styles.sectionHeading, { color: theme.text }]}>Udhar records</Text>
            <Text style={[styles.sectionSubHeading, { color: theme.subtle }]}>
              {plural(debtStats.totalCount, 'person', 'people')} · {debtStats.openRecords} open
            </Text>
          </View>
          <TouchableOpacity
            onPress={() => openAddModal('lent')}
            style={[styles.addNewDebtBtn, { backgroundColor: theme.primary }]}
            activeOpacity={0.85}
          >
            <AppIcon name="plus" size={13} color="#ffffff" />
            <Text style={styles.addNewDebtBtnText}>Add Udhar</Text>
          </TouchableOpacity>
        </View>

        {/* Subtabs */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.subTabsScrollContent}
          keyboardShouldPersistTaps="always"
        >
          {[
            { key: 'all', label: `All (${debtStats.totalCount})` },
            { key: 'receive', label: `To receive (${debtStats.pendingLentCount})` },
            { key: 'pay', label: `To pay (${debtStats.pendingBorrowedCount})` },
            { key: 'settled', label: 'Settled' },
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
                    : {
                        backgroundColor: theme.surfaceAlt || 'rgba(148, 163, 184, 0.1)',
                        borderColor: theme.borderSoft || theme.border,
                        borderWidth: 1,
                      },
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

        {/* Search Bar */}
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
            placeholder="Search person name, notes, amount..."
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
      </View>

      {/* Lists draw a frame after the page opens, so opening it is instant. */}
      <Deferred minHeight={320}>
      {/* 4. DEBT CARDS LIST */}
      <View style={styles.listContainer}>
        {filteredPeople.length === 0 ? (
          <View
            style={[
              styles.emptyCard,
              {
                backgroundColor: theme.surface,
                borderColor: theme.borderSoft || theme.border,
              },
            ]}
          >
            <Text style={{ fontSize: 32 }}>🤝</Text>
            <Text style={[styles.emptyTitle, { color: theme.text }]}>{searchQuery ? 'No matches' : 'No udhar yet'}</Text>
            <Text style={[styles.emptySub, { color: theme.subtle }]}>
              {searchQuery ? 'Try a different name or amount.' : 'Tap "Add Udhar" to track money you lent or borrowed.'}
            </Text>
            <TouchableOpacity onPress={() => openAddModal('lent')} style={[styles.addNewDebtBtn, { backgroundColor: theme.primary }]}>
              <Text style={styles.addNewDebtBtnText}>Add Udhar</Text>
            </TouchableOpacity>
          </View>
        ) : (
          filteredPeople.map(person => {
            const open = person.toReceive + person.toPay > 0;
            const net = person.toReceive - person.toPay;
            const both = person.toReceive > 0 && person.toPay > 0;
            const expanded = expandedKey === person.key;
            const tone = !open ? theme.subtle : net >= 0 ? theme.success : theme.danger;
            const anyPaid = person.settled > 0;
            const label = !open
              ? 'All settled'
              : both
              ? net >= 0 ? 'To receive, after what you owe' : 'To pay, after what they owe'
              : person.toReceive > 0 ? 'To receive' : 'To pay';
            // Interest agreed on any open udhar, simple interest from the day it was given.
            const interest = person.records.reduce((sum, d) => {
              const rate = Number(d.interestRate) || 0;
              return rate > 0 && d.status !== 'settled' ? sum + simpleInterest(recordLeft(d), rate, d.date, localDateISO()) : sum;
            }, 0);
            const lastType = person.records[0]?.type || 'lent';

            return (
              <View
                key={person.key}
                style={[styles.debtCard, { backgroundColor: theme.surface, borderColor: theme.borderSoft || theme.border }]}
              >
                <TouchableOpacity
                  style={styles.debtCardMainRow}
                  onPress={() => setExpandedKey(expanded ? null : person.key)}
                  activeOpacity={0.7}
                  accessibilityRole="button"
                  accessibilityState={{ expanded }}
                  accessibilityLabel={`${person.name}, ${open ? `${label} ${money(Math.abs(net), state.currency)}` : `all settled, ${money(person.total, state.currency)}`}, ${plural(person.records.length, 'udhar', 'udhar')}`}
                >
                  <View
                    style={[
                      styles.debtAvatarCircle,
                      { backgroundColor: !open ? theme.successSoft : net >= 0 ? theme.primarySoft : theme.dangerSoft, borderColor: !open ? theme.success : net >= 0 ? theme.primary : theme.danger },
                    ]}
                  >
                    <Text style={[styles.debtAvatarText, { color: theme.text }]}>{person.name[0]?.toUpperCase() || '?'}</Text>
                  </View>

                  <View style={styles.debtInfoCol}>
                    <Text style={[styles.debtPersonName, { color: theme.text }]} numberOfLines={1}>
                      {person.name}
                    </Text>
                    <Text style={[styles.personMeta, { color: theme.subtle }]} numberOfLines={1}>
                      {plural(person.records.length, 'udhar', 'udhar')} · {latestLabel(person.lastDate)}
                    </Text>
                  </View>

                  <View style={styles.debtAmountCol}>
                    <Text style={[styles.debtAmountValue, { color: tone }]} numberOfLines={1}>
                      {open ? `${net >= 0 ? '+' : '−'}${money(Math.abs(net), state.currency)}` : money(person.total, state.currency)}
                    </Text>
                    <Text style={[styles.personAmountLabel, { color: open ? theme.muted : theme.success }]} numberOfLines={1}>
                      {open ? (both ? 'Net' : label) : '✓ Settled'}
                    </Text>
                  </View>
                </TouchableOpacity>

                {both ? (
                  <Text style={[styles.interestLine, { color: theme.muted }]}>
                    They owe you {money(person.toReceive, state.currency)} · you owe them {money(person.toPay, state.currency)}
                  </Text>
                ) : null}
                {interest > 0 ? (
                  <Text style={[styles.interestLine, { color: theme.muted }]}>
                    Interest so far {money(interest, state.currency)}
                  </Text>
                ) : null}

                {anyPaid && open ? (
                  <View style={styles.progressWrap}>
                    <View style={[styles.progressTrack, { backgroundColor: theme.surfaceAlt }]}>
                      <View style={[styles.progressFill, { width: `${Math.min(100, (person.settled / (person.total || 1)) * 100)}%`, backgroundColor: theme.warning }]} />
                    </View>
                    <Text style={[styles.progressText, { color: theme.subtle }]}>
                      {money(person.settled, state.currency)} of {money(person.total, state.currency)} settled
                    </Text>
                  </View>
                ) : null}

                <View style={[styles.debtBottomStrip, { borderTopColor: theme.borderSoft || 'rgba(148, 163, 184, 0.12)' }]}>
                  <TouchableOpacity
                    onPress={() => setExpandedKey(expanded ? null : person.key)}
                    activeOpacity={0.7}
                    hitSlop={{ top: 8, bottom: 8, left: 4, right: 4 }}
                    style={styles.detailsToggle}
                  >
                    <Text style={[styles.debtOriginalText, { color: theme.primary }]}>
                      {expanded ? 'Hide details' : 'Details'}
                    </Text>
                    <AppIcon name={expanded ? 'chevron-up' : 'chevron-down'} size={12} color={theme.primary} />
                  </TouchableOpacity>

                  <View style={styles.debtActionsRow}>
                    {person.toReceive > 0 ? (
                      <TouchableOpacity onPress={() => openPaymentSheet(person, 'lent')} style={styles.settleActionBtn} activeOpacity={0.85}>
                        <AppIcon name="check" size={11} color={theme.success} />
                        <Text style={[styles.settleActionBtnText, { color: theme.success }]}>Got Paid</Text>
                      </TouchableOpacity>
                    ) : null}
                    {person.toPay > 0 ? (
                      <TouchableOpacity onPress={() => openPaymentSheet(person, 'borrowed')} style={styles.settleActionBtn} activeOpacity={0.85}>
                        <AppIcon name="check" size={11} color={theme.success} />
                        <Text style={[styles.settleActionBtnText, { color: theme.success }]}>Paid Back</Text>
                      </TouchableOpacity>
                    ) : null}
                    <TouchableOpacity
                      onPress={() => openAddModal(lastType, person.name)}
                      style={[styles.iconOnlyActionBtn, { backgroundColor: theme.surfaceAlt, borderColor: theme.borderSoft || theme.border }]}
                      activeOpacity={0.7}
                      accessibilityLabel={`Add more udhar with ${person.name}`}
                    >
                      <AppIcon name="plus" size={12} color={theme.primary} />
                    </TouchableOpacity>
                  </View>
                </View>

                {/* Each udhar with this person, newest first, with its repayments */}
                {expanded ? (
                  <View style={[styles.historyBox, { borderTopColor: theme.borderSoft || theme.border }]}>
                    {person.records.map(debt => {
                      const isLent = debt.type === 'lent';
                      const left = recordLeft(debt);
                      const settled = debt.status === 'settled' || left === 0;
                      const payments: DebtPayment[] =
                        debt.payments || (debt.settledAmount > 0 ? [{ id: `${debt.id}_legacy`, date: debt.date, amount: debt.settledAmount }] : []);
                      return (
                        <View key={debt.id} style={styles.recordBlock}>
                          <View style={styles.historyRow}>
                            <View style={[styles.recordDot, { backgroundColor: isLent ? theme.success : theme.danger }]} />
                            <View style={{ flex: 1 }}>
                              <Text style={[styles.historyAmount, { color: theme.text }]}>
                                {isLent ? 'Lent' : 'Borrowed'} {money(debt.amount, state.currency)}
                              </Text>
                              <Text style={[styles.historyMeta, { color: theme.subtle }]} numberOfLines={2}>
                                {formatRecordDate(debt.date).label}
                                {debt.dueDate && debt.dueDate !== 'Anytime' ? ` · due ${debt.dueDate}` : ''}
                                {debt.interestRate ? ` · ${debt.interestRate}% a year` : ''}
                                {debt.notes ? ` · ${debt.notes}` : ''}
                              </Text>
                            </View>
                            <Text style={[styles.recordLeft, { color: settled ? theme.success : theme.muted }]}>
                              {settled ? '✓ Settled' : left < debt.amount ? `${money(left, state.currency)} left` : 'Pending'}
                            </Text>
                            <TouchableOpacity
                              onPress={() => openEditModal(debt)}
                              style={[styles.iconOnlyActionBtn, { backgroundColor: theme.surfaceAlt, borderColor: theme.borderSoft || theme.border }]}
                              activeOpacity={0.7}
                              accessibilityLabel={`Edit udhar of ${money(debt.amount, state.currency)} with ${debt.personName}`}
                            >
                              <AppIcon name="edit" size={11} color={theme.primary} />
                            </TouchableOpacity>
                            <TouchableOpacity
                              onPress={() => handleDeleteDebtAction(debt)}
                              style={[styles.iconOnlyActionBtn, { backgroundColor: theme.surface, borderColor: theme.dangerSoft }]}
                              activeOpacity={0.7}
                              accessibilityLabel={`Delete udhar of ${money(debt.amount, state.currency)} with ${debt.personName}`}
                            >
                              <AppIcon name="trash" size={11} color={theme.danger} />
                            </TouchableOpacity>
                          </View>
                          {payments.map(payment => (
                            <View key={payment.id} style={[styles.historyRow, styles.paymentRow]}>
                              <AppIcon name="corner-down-right" size={12} color={theme.subtle} />
                              <Text style={[styles.historyMeta, { color: theme.text, flex: 1 }]} numberOfLines={1}>
                                {money(payment.amount, state.currency)} {isLent ? 'got back' : 'paid back'} · {formatRecordDate(payment.date).label}
                                {payment.note ? ` · ${payment.note}` : ''}
                              </Text>
                              <TouchableOpacity
                                onPress={() => handleRemovePayment(debt, payment)}
                                style={styles.historyRemove}
                                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                                accessibilityLabel="Remove this payment"
                              >
                                <AppIcon name="close" size={11} color={theme.danger} />
                              </TouchableOpacity>
                            </View>
                          ))}
                        </View>
                      );
                    })}
                  </View>
                ) : null}
              </View>
            );
          })
        )}
      </View>

      </Deferred>
      {/* 5. ADD UDHAR MODAL */}
      <DebtFormModal addModalVisible={addModalVisible} setAddModalVisible={setAddModalVisible} sheetBottomPadding={sheetBottomPadding} theme={theme} editingId={editingId} setDebtForm={setDebtForm} debtForm={debtForm} handleSaveDebt={handleSaveDebt} people={allPeopleNames} />

      {/* 6. RECORD A (PARTIAL) PAYMENT */}
      <Modal
        visible={!!paymentDebt}
        animationType="slide"
        transparent
        statusBarTranslucent navigationBarTranslucent
        onRequestClose={() => setPaymentDebt(null)}
      >
        <KeyboardAvoidingView behavior="padding" style={styles.modalBackdrop}>
          <Pressable style={styles.modalBackdropPressable} onPress={() => setPaymentDebt(null)} />
          <View style={[styles.modalSheet, { paddingBottom: sheetBottomPadding, backgroundColor: theme.surface, borderColor: theme.borderSoft || theme.border }]}>
            <View style={styles.modalHandleBar} />
            <View style={styles.modalHeader}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.modalTitle, { color: theme.text }]}>
                  {paymentDebt?.type === 'lent' ? `Got paid by ${paymentDebt?.name}` : `Paid back ${paymentDebt?.name || ''}`}
                </Text>
                <Text style={[styles.modalSub, { color: theme.subtle }]}>
                  Pending: {money(paymentRemaining, state.currency)} · enter a part or the full amount
                  {paymentDebt && paymentDebt.records.length > 1 ? ' · the oldest udhar is cleared first' : ''}
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => setPaymentDebt(null)}
                style={[styles.modalCloseBtn, { backgroundColor: theme.surfaceAlt || 'rgba(0,0,0,0.05)' }]}
              >
                <AppIcon name="close" size={13} color={theme.text} />
              </TouchableOpacity>
            </View>

            <ScrollView
              showsVerticalScrollIndicator={false}
              style={{ flexShrink: 1 }}
              contentContainerStyle={{ paddingBottom: 32 }}
              keyboardShouldPersistTaps="handled"
            >
              <Field
                label="Amount (₹) *"
                value={paymentForm.amount}
                onChangeText={v => setPaymentForm({ ...paymentForm, amount: v })}
                placeholder="0.00"
                keyboardType="decimal-pad"
              />
              <View style={styles.quickPresetsRow}>
                {[
                  { label: 'Full', value: paymentRemaining },
                  { label: 'Half', value: Math.round(paymentRemaining / 2) },
                ].map(chip => (
                  <TouchableOpacity
                    key={chip.label}
                    onPress={() => setPaymentForm({ ...paymentForm, amount: String(chip.value) })}
                    style={[
                      styles.quickPresetChip,
                      { backgroundColor: theme.surfaceAlt || 'rgba(148, 163, 184, 0.08)', borderColor: theme.borderSoft || theme.border },
                    ]}
                  >
                    <Text style={[styles.quickPresetText, { color: theme.text }]}>
                      {chip.label} · {money(chip.value, state.currency)}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
              <DatePickerField label="Date" value={paymentForm.date} onChange={date => setPaymentForm({ ...paymentForm, date })} />
              <Field
                label="Note"
                value={paymentForm.note}
                onChangeText={v => setPaymentForm({ ...paymentForm, note: v })}
                placeholder="e.g. Paid by UPI, cash..."
              />
              <View style={{ marginTop: 16, marginBottom: 24 }}>
                <Button label="Save Payment" onPress={handleSavePayment} tone="primary" />
              </View>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
});
