import React, { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Modal,
  Pressable,
  ScrollView,
  Switch,
  View,
} from 'react-native';
import { Text, TextInput } from '../components/AppText';
import { TouchableOpacity } from '../components/Touchable';
import { KeyboardAvoidingView } from '../components/KeyboardAvoidingView';
import { money } from '../components/UI';
import { CreditCard, HisabPatch, HisabState, SavingsGoal, Transaction } from '../types';
import { useAppTheme } from '../theme/appTheme';
import { AppIcon } from '../components/AppIcon';
import { useHisabAction, useHisabSelector } from '../navigation/HisabAppContext';
import { HeroGlow } from '../components/HeroGlow';
import { StatStrip } from '../components/StatStrip';
import { formatMonthLabel, localMonthISO } from '../utils/date';
import { plural } from '../utils/fastFormat';
import { PinSetupModal, PinSetupMode } from '../components/PinSetupModal';
import { appVersionLabel } from '../utils/appVersion';
import { useSheetBottomPadding } from '../components/useSheetBottomPadding';
import { styles } from './BudgetsScreen.styles';
import { BackupRows } from './settings/BackupRows';
import { BankAlertsRow } from './settings/BankAlertsRow';
import { useSettingsSheetRequest } from './settings/settingsSheetRequest';

const getLocalAuth = () => {
  try {
    // Optional native module: required lazily so a build without it still runs.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const mod = require('expo-local-authentication');
    if (mod && typeof mod.hasHardwareAsync === 'function') {
      return mod;
    }
    return null;
  } catch {
    return null;
  }
};

export const BudgetsScreen = React.memo(function BudgetsScreen({
  state,
  setState,
  defaultState,
  txs,
  form,
  setForm,
  localOnly,
  user,
  backupText,
  setBackupText,
  importText,
  setImportText,
  numeric,
  patch,
  addCreditCard,
  removeCreditCard,
  recordCardPayment,
  getCreditCardSpend,
  addGoal,
  removeGoal,
  contributeGoal,
  syncStatus,
  buildBackup,
  importBackup,
  onOpenAuth,
  logoutUser,
}: {
  state: HisabState;
  setState: (state: HisabState) => void;
  defaultState: HisabState;
  txs: Transaction[];
  form: any;
  setForm: (form: any) => void;
  localOnly: boolean;
  user: any;
  syncStatus?: string;
  backupText: string;
  setBackupText: (text: string) => void;
  importText: string;
  setImportText: (text: string) => void;
  numeric: (v: any) => number;
  patch: HisabPatch;
  addCreditCard: () => void;
  removeCreditCard: (id: string) => void;
  recordCardPayment: (card: CreditCard) => void;
  getCreditCardSpend: (cardId: string) => number;
  addGoal: () => void;
  removeGoal: (id: string) => void;
  contributeGoal: (goal: SavingsGoal) => void;
  buildBackup: () => void;
  importBackup: () => void;
  onOpenAuth: () => void;
  logoutUser: () => void;
}) {
  const theme = useAppTheme();
  const setActiveModalOpen = useHisabAction('setActiveModalOpen');
  const setAppLockPin = useHisabAction('setAppLockPin');
  const [pinSetupMode, setPinSetupMode] = useState<PinSetupMode | null>(null);
  const [, setBiometricAvailable] = useState(true);
  const [activeSheet, setActiveSheet] = useState<null | 'appearance' | 'security' | 'budgets' | 'backup'>(null);
  useSettingsSheetRequest(setActiveSheet);

  useEffect(() => {
    setActiveModalOpen(Boolean(activeSheet));
    return () => {
      setActiveModalOpen(false);
    };
  }, [activeSheet, setActiveModalOpen]);

  useEffect(() => {
    try {
      const LocalAuth = getLocalAuth();
      if (LocalAuth) {
        LocalAuth.hasHardwareAsync()
          .then((hasHw: boolean) => {
            if (hasHw) {
              LocalAuth.isEnrolledAsync()
                .then((enrolled: boolean) => setBiometricAvailable(enrolled))
                .catch(() => undefined);
            }
          })
          .catch(() => undefined);
      }
    } catch {
      setBiometricAvailable(true);
    }
  }, []);

  const themeList: { id: 'light' | 'midnight' | 'emerald' | 'oled'; label: string; previewBg: string; heroColor: string; textColor: string }[] = [
    { id: 'light', label: 'Purple Light', previewBg: '#f8fafc', heroColor: theme.primary, textColor: '#0f172a' },
    { id: 'midnight', label: 'Midnight', previewBg: '#0f172a', heroColor: '#1e293b', textColor: '#f8fafc' },
    { id: 'emerald', label: 'Emerald', previewBg: '#041411', heroColor: '#065f46', textColor: '#ecfdf5' },
    { id: 'oled', label: 'OLED Black', previewBg: '#000000', heroColor: '#18181b', textColor: '#fafafa' },
  ];

  const totalBudget = useMemo(
    () => Object.values(state.budgets).reduce((sum, value) => sum + numeric(value), 0),
    [state.budgets, numeric],
  );

  const monthlySpend = useMemo(
    () => txs.filter(tx => tx.type === 'expense').reduce((sum, tx) => sum + tx.amount, 0),
    [txs],
  );

  const remainingBudget = Math.max(0, totalBudget - monthlySpend);
  const budgetUsagePercent = totalBudget > 0 ? Math.min(100, Math.round((monthlySpend / totalBudget) * 100)) : 0;
  const overBudget = totalBudget > 0 && monthlySpend > totalBudget;

  // The month on screen: "per day" only makes sense while it is still running.
  const viewedMonth = useHisabSelector(app => app.currentMonth) || localMonthISO();
  const todayMonth = localMonthISO();
  const daysLeft = useMemo(() => {
    if (viewedMonth !== todayMonth) return 0;
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate() - now.getDate() + 1;
  }, [viewedMonth, todayMonth]);

  const spentByCategory = useMemo(() => {
    const map: Record<string, number> = {};
    txs.forEach(tx => {
      if (tx.type === 'expense') map[tx.category] = (map[tx.category] || 0) + tx.amount;
    });
    return map;
  }, [txs]);
  const limitsSet = Object.values(state.budgets).filter(limit => numeric(limit) > 0).length;
  const overLimitCount = Object.entries(state.budgets).filter(([cat, limit]) => numeric(limit) > 0 && (spentByCategory[cat] || 0) > numeric(limit)).length;
  const topCategory = Object.entries(spentByCategory).sort((a, b) => b[1] - a[1])[0];
  const pinEnabled = Boolean(state.pinEnabled);
  const biometricEnabled = state.biometricEnabled !== false;

  const currentThemeLabel = themeList.find(t => t.id === (state.theme || 'light'))?.label || 'Purple Light';

  const userName = user?.displayName || user?.email?.split('@')[0] || 'Guest User';
  const userEmail = user?.email || (localOnly || user?.isAnonymous ? 'Offline mode · saved on this phone only' : 'Not signed in');

  return (
    <View style={styles.screen}>
      {/* ========================================================================= */}
      {/* 1. HERO CARD */}
      {/* ========================================================================= */}
      <View style={[styles.heroCard, { backgroundColor: theme.hero, borderColor: theme.heroBorder }]}>
        <HeroGlow radius={19} accent="#a78bfa" />
        <View style={styles.heroTopRow}>
          <View style={[styles.heroIconBox, { backgroundColor: 'rgba(255, 255, 255, 0.14)', borderColor: 'rgba(255, 255, 255, 0.18)' }]}>
            <AppIcon name="wallet" size={24} color="#ffffff" />
          </View>
          <View style={styles.heroCopy}>
            <Text style={styles.heroKicker}>{viewedMonth === todayMonth ? 'SPENT THIS MONTH' : `SPENT IN ${formatMonthLabel(viewedMonth).toUpperCase()}`}</Text>
            <Text style={styles.heroMainAmount} numberOfLines={1} adjustsFontSizeToFit>
              {money(monthlySpend, state.currency)}
            </Text>
            <Text style={styles.heroSubText} numberOfLines={1}>
              {totalBudget > 0 ? `${budgetUsagePercent}% of ${money(totalBudget, state.currency)} monthly budget` : 'No monthly budget set yet'}
            </Text>
          </View>
        </View>

        {/* Budget Progress Bar */}
        <View style={styles.heroTrackWrap}>
          <View style={styles.heroTrackHeader}>
            <Text style={styles.heroTrackLabel}>Budget used</Text>
            <Text style={styles.heroTrackVal}>{budgetUsagePercent}%</Text>
          </View>
          <View style={styles.heroTrackBg}>
            <View
              style={[
                styles.heroTrackFill,
                {
                  width: `${budgetUsagePercent}%`,
                  backgroundColor: budgetUsagePercent > 90 ? theme.danger : budgetUsagePercent > 70 ? theme.warning : '#a78bfa',
                },
              ]}
            />
          </View>
        </View>

        <View style={styles.heroFooter}>
          <Text style={styles.heroFooterText}>
            {totalBudget <= 0 ? 'Set category limits to see what is left' : overBudget ? 'Over budget by ' : 'Left to spend: '}
            {totalBudget > 0 ? (
              <Text style={{ color: overBudget ? '#fca5a5' : '#ffffff', fontWeight: '900' }}>
                {money(overBudget ? monthlySpend - totalBudget : remainingBudget, state.currency)}
              </Text>
            ) : null}
          </Text>
        </View>
      </View>

      {/* 2. KEY NUMBERS: what the top card does not already say */}
      <StatStrip
        items={[
          {
            label: 'Per day',
            value: totalBudget > 0 && daysLeft > 0 ? money(Math.floor(remainingBudget / daysLeft), state.currency) : '–',
            sub:
              totalBudget <= 0
                ? 'Set a budget'
                : daysLeft > 0
                  ? `for ${plural(daysLeft, 'day')} left`
                  : viewedMonth < todayMonth
                    ? 'Month is over'
                    : 'Not started yet',
            icon: 'calendar',
          },
          {
            label: 'Over limit',
            value: String(overLimitCount),
            sub: limitsSet === 0 ? 'No limits set' : overLimitCount === 0 ? 'All within limits' : `of ${plural(limitsSet, 'limit')}`,
            icon: overLimitCount > 0 ? 'bell' : 'shield-check',
            tint: overLimitCount > 0 ? theme.danger : theme.success,
            valueColor: overLimitCount > 0 ? theme.danger : undefined,
          },
          {
            label: 'Top spend',
            value: topCategory ? money(topCategory[1], state.currency) : '–',
            sub: topCategory ? topCategory[0] : 'Nothing spent yet',
            icon: 'reports',
            tint: theme.accent,
          },
        ]}
      />

      {/* ========================================================================= */}
      {/* 3. QUICK SETTINGS SECTION */}
      {/* ========================================================================= */}
      <View style={styles.sectionWrap}>
        <Text style={[styles.sectionHeading, { color: theme.text }]}>Quick settings</Text>
        <View style={[styles.menuCard, { backgroundColor: theme.surface, borderColor: theme.border }]}>
          {/* App Lock */}
          <TouchableOpacity style={styles.menuRow} onPress={() => setActiveSheet('security')} activeOpacity={0.7}>
            <View style={[styles.menuIconWrap, { backgroundColor: theme.primarySoft }]}>
              <AppIcon name="lock" size={17} color={theme.primary} />
            </View>
            <View style={styles.menuTextCol}>
              <Text style={[styles.menuRowTitle, { color: theme.text }]}>App lock</Text>
              <Text style={[styles.menuRowSub, { color: state.pinNeedsUpdate ? theme.danger : theme.muted }]}>
                {!pinEnabled ? 'Not set' : state.pinNeedsUpdate ? 'Weak PIN, change it' : biometricEnabled ? 'PIN & biometrics' : 'PIN'}
              </Text>
            </View>
            <Text style={pinEnabled ? styles.greenOnText : [styles.greenOnText, { color: theme.success }, { color: theme.muted }]}>
              {pinEnabled ? 'On ›' : 'Off ›'}
            </Text>
          </TouchableOpacity>

          <View style={[styles.rowDivider, { backgroundColor: theme.borderSoft }]} />

          {/* Monthly Budget */}
          <TouchableOpacity style={styles.menuRow} onPress={() => setActiveSheet('budgets')} activeOpacity={0.7}>
            <View style={[styles.menuIconWrap, { backgroundColor: theme.primarySoft }]}>
              <AppIcon name="wallet" size={17} color={theme.primary} />
            </View>
            <View style={styles.menuTextCol}>
              <Text style={[styles.menuRowTitle, { color: theme.text }]}>Category budgets</Text>
              <Text style={[styles.menuRowSub, { color: theme.muted }]}>
                {totalBudget > 0 ? `${money(monthlySpend, state.currency)} of ${money(totalBudget, state.currency)} spent` : 'No limits set · tap to add'}
              </Text>
            </View>
            <AppIcon name="chevron-right" size={16} color={theme.muted} />
          </TouchableOpacity>

          <View style={[styles.rowDivider, { backgroundColor: theme.borderSoft }]} />

          {/* Appearance */}
          <TouchableOpacity style={styles.menuRow} onPress={() => setActiveSheet('appearance')} activeOpacity={0.7}>
            <View style={[styles.menuIconWrap, { backgroundColor: theme.primarySoft }]}>
              <AppIcon name="sliders" size={17} color={theme.primary} />
            </View>
            <View style={styles.menuTextCol}>
              <Text style={[styles.menuRowTitle, { color: theme.text }]}>Themes & appearance</Text>
              <Text style={[styles.menuRowSub, { color: theme.muted }]}>{currentThemeLabel}</Text>
            </View>
            <AppIcon name="chevron-right" size={16} color={theme.muted} />
          </TouchableOpacity>
        </View>
      </View>

      {/* ========================================================================= */}
      {/* 4. ACCOUNT SECTION */}
      {/* ========================================================================= */}
      <View style={styles.sectionWrap}>
        <Text style={[styles.sectionHeading, { color: theme.text }]}>Account</Text>
        <View style={[styles.menuCard, { backgroundColor: theme.surface, borderColor: theme.border, padding: 14, gap: 14 }]}>
          <TouchableOpacity style={styles.accountProfileRow} onPress={onOpenAuth} activeOpacity={0.7}>
            <View style={[styles.accountAvatarCircle, { backgroundColor: theme.primary }]}>
              <AppIcon name="user" size={22} color="#ffffff" />
            </View>

            <View style={styles.accountProfileInfo}>
              <Text style={[styles.accountNameText, { color: theme.text }]} numberOfLines={1}>
                {userName}
              </Text>
              <Text style={[styles.accountEmailText, { color: theme.muted }]} numberOfLines={1}>
                {userEmail}
              </Text>
            </View>

            <AppIcon name="chevron-right" size={16} color={theme.muted} />
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => {
              if (localOnly || !user || user.isAnonymous) {
                onOpenAuth();
              } else {
                logoutUser();
              }
            }}
            // Signing in is a normal action (brand colour); only signing out is styled as a warning.
            style={[
              styles.signOutBtn,
              localOnly || !user || user.isAnonymous
                ? { borderColor: theme.primary, backgroundColor: theme.primary }
                : { borderColor: theme.danger },
            ]}
            activeOpacity={0.8}
          >
            <Text style={[styles.signOutBtnText, { color: theme.danger }, (localOnly || !user || user.isAnonymous) && { color: '#ffffff' }]}>
              {localOnly || !user || user.isAnonymous ? 'Sign in' : 'Sign out'}
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* ========================================================================= */}
      {/* 5. DATA & BACKUP SECTION */}
      {/* ========================================================================= */}
      <View style={styles.sectionWrap}>
        <Text style={[styles.sectionHeading, { color: theme.text }]}>Data & backup</Text>
        <View style={[styles.menuCard, { backgroundColor: theme.surface, borderColor: theme.border }]}>
          {/* Backup & Restore */}
          <TouchableOpacity style={styles.menuRow} onPress={() => setActiveSheet('backup')} activeOpacity={0.7}>
            <View style={[styles.menuIconWrap, { backgroundColor: theme.primarySoft }]}>
              <AppIcon name="cloud" size={17} color={theme.primary} />
            </View>
            <View style={styles.menuTextCol}>
              <Text style={[styles.menuRowTitle, { color: theme.text }]}>Backup & restore</Text>
              <Text style={[styles.menuRowSub, { color: theme.muted }]}>Export or import JSON data</Text>
            </View>
            <AppIcon name="chevron-right" size={16} color={theme.muted} />
          </TouchableOpacity>

          <View style={[styles.rowDivider, { backgroundColor: theme.borderSoft }]} />

          {/* Quick Export Data */}
          <TouchableOpacity style={styles.menuRow} onPress={buildBackup} activeOpacity={0.7}>
            <View style={[styles.menuIconWrap, { backgroundColor: theme.primarySoft }]}>
              <AppIcon name="download" size={17} color={theme.primary} />
            </View>
            <View style={styles.menuTextCol}>
              <Text style={[styles.menuRowTitle, { color: theme.text }]}>Quick export</Text>
              <Text style={[styles.menuRowSub, { color: theme.muted }]}>Share or save a full JSON backup</Text>
            </View>
            <AppIcon name="chevron-right" size={16} color={theme.muted} />
          </TouchableOpacity>

          <View style={[styles.rowDivider, { backgroundColor: theme.borderSoft }]} />
          <BackupRows />
          <BankAlertsRow />
          <View style={[styles.rowDivider, { backgroundColor: theme.borderSoft }]} />

          {/* Help & Support */}
          <TouchableOpacity
            style={styles.menuRow}
            onPress={() =>
              Alert.alert(
                'Help & security',
                'Your records are saved on this phone and, when you are signed in, synced to your private Firebase account. Only you can read your cloud records. Data on the phone is protected by App Lock, not encrypted, so also keep a screen lock on your phone.',
              )
            }
            activeOpacity={0.7}
          >
            <View style={[styles.menuIconWrap, { backgroundColor: theme.primarySoft }]}>
              <AppIcon name="shield-check" size={17} color={theme.primary} />
            </View>
            <View style={styles.menuTextCol}>
              <Text style={[styles.menuRowTitle, { color: theme.text }]}>Help & security</Text>
              <Text style={[styles.menuRowSub, { color: theme.muted }]}>{appVersionLabel()}</Text>
            </View>
            <AppIcon name="chevron-right" size={16} color={theme.muted} />
          </TouchableOpacity>
        </View>
      </View>

      {/* ========================================================================= */}
      {/* 6. MODAL SHEETS */}
      {/* ========================================================================= */}

      {/* CATEGORY BUDGETS SHEET */}
      <SettingsSheet title="Category budgets" visible={activeSheet === 'budgets'} onClose={() => setActiveSheet(null)}>
        <Text style={[styles.sheetSubtitle, { color: theme.muted, marginBottom: 12 }]}>
          Set a monthly spending limit for any category
        </Text>
        <View style={{ gap: 12 }}>
          {Object.entries(state.budgets).map(([cat, limit]) => {
            const spent = txs.filter(tx => tx.category === cat && tx.type === 'expense').reduce((s, tx) => s + tx.amount, 0);
            const numLimit = numeric(limit);
            const hasLimit = numLimit > 0;
            const pct = hasLimit ? Math.min(100, Math.round((spent / numLimit) * 100)) : 0;

            return (
              <View key={cat} style={[styles.categoryBudgetCard, { backgroundColor: theme.surfaceAlt, borderColor: theme.border }]}>
                <View style={styles.catCardHead}>
                  <View style={[styles.catIconBox, { backgroundColor: theme.primarySoft }]}>
                    <AppIcon name="wallet" size={16} color={theme.primary} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.catName, { color: theme.text }]}>{cat}</Text>
                    <Text style={[styles.catSub, { color: theme.muted }]}>
                      {hasLimit
                        ? `${money(spent, state.currency)} spent of ${money(numLimit, state.currency)}`
                        : `${money(spent, state.currency)} spent · no limit set`}
                    </Text>
                  </View>
                  <View style={[styles.catUsageBadge, { backgroundColor: !hasLimit ? theme.surface : pct > 90 ? theme.dangerSoft : pct > 70 ? theme.warningSoft : theme.successSoft }]}>
                    <Text style={[styles.catUsageText, { color: !hasLimit ? theme.muted : pct > 90 ? theme.danger : pct > 70 ? theme.warning : theme.success }]}>
                      {hasLimit ? `${pct}%` : 'No limit'}
                    </Text>
                  </View>
                </View>

                <View style={styles.catTrackWrap}>
                  <View style={[styles.catTrackBg, { backgroundColor: theme.input }]}>
                    <View
                      style={[
                        styles.catTrackFill,
                        {
                          width: `${pct}%`,
                          backgroundColor: pct > 90 ? theme.danger : pct > 70 ? theme.warning : theme.primary,
                        },
                      ]}
                    />
                  </View>
                </View>

                <View style={styles.catInputRow}>
                  <Text style={[styles.catInputLabel, { color: theme.subtle }]}>Monthly limit</Text>
                  <TextInput
                    style={[styles.catLimitInput, { color: theme.text, backgroundColor: theme.surface, borderColor: theme.borderSoft }]}
                    value={String(limit || '')}
                    onChangeText={value => patch(current => ({ budgets: { ...current.budgets, [cat]: numeric(value) } }))}
                    placeholder="Not set"
                    placeholderTextColor={theme.muted}
                    keyboardType="decimal-pad"
                    returnKeyType="done"
                    blurOnSubmit
                  />
                </View>
              </View>
            );
          })}
        </View>
      </SettingsSheet>

      {/* SECURITY SHEET */}
      <SettingsSheet title="Security & PIN" visible={activeSheet === 'security'} onClose={() => setActiveSheet(null)}>
        <View style={[styles.menuCard, { backgroundColor: theme.surfaceAlt, borderColor: theme.border }]}>
          <View style={styles.menuRow}>
            <View style={[styles.menuIconWrap, { backgroundColor: theme.primarySoft }]}>
              <AppIcon name="lock" size={17} color={theme.primary} />
            </View>
            <View style={styles.menuTextCol}>
              <Text style={[styles.menuRowTitle, { color: theme.text }]}>App lock (PIN)</Text>
              <Text style={[styles.menuRowSub, { color: theme.muted }]}>Ask for your 4-digit PIN when the app opens</Text>
            </View>
            <Switch
              value={pinEnabled}
              onValueChange={val => setPinSetupMode(val ? 'create' : 'disable')}
              trackColor={{ false: theme.dark ? 'rgba(255,255,255,0.22)' : '#C9D0DB', true: theme.primary }}
              thumbColor="#ffffff"
              accessibilityLabel="App lock"
            />
          </View>

          {pinEnabled && (
            <>
              <View style={[styles.rowDivider, { backgroundColor: theme.borderSoft }]} />
              {state.pinNeedsUpdate ? (
                <Text style={[styles.menuRowSub, { color: theme.danger, paddingHorizontal: 14, paddingTop: 12 }]}>
                  Your PIN is the old default or easy to guess. Change it to keep the app locked.
                </Text>
              ) : null}
              <TouchableOpacity style={styles.menuRow} onPress={() => setPinSetupMode('change')} activeOpacity={0.7} accessibilityRole="button">
                <View style={[styles.menuIconWrap, { backgroundColor: theme.primarySoft }]}>
                  <AppIcon name="lock" size={17} color={theme.primary} />
                </View>
                <View style={styles.menuTextCol}>
                  <Text style={[styles.menuRowTitle, { color: theme.text }]}>Change PIN</Text>
                  <Text style={[styles.menuRowSub, { color: theme.muted }]}>Needs your current PIN</Text>
                </View>
                <AppIcon name="chevron-right" size={16} color={theme.muted} />
              </TouchableOpacity>
            </>
          )}

          <View style={[styles.rowDivider, { backgroundColor: theme.borderSoft }]} />

          <View style={styles.menuRow}>
            <View style={[styles.menuIconWrap, { backgroundColor: theme.primarySoft }]}>
              <AppIcon name="shield-check" size={17} color={theme.primary} />
            </View>
            <View style={styles.menuTextCol}>
              <Text style={[styles.menuRowTitle, { color: theme.text }]}>Fingerprint or face unlock</Text>
              <Text style={[styles.menuRowSub, { color: theme.muted }]}>
                {pinEnabled ? 'Unlock with your fingerprint or face' : 'Turn on App Lock first'}
              </Text>
            </View>
            <Switch
              value={pinEnabled && biometricEnabled}
              disabled={!pinEnabled}
              onValueChange={val => patch({ biometricEnabled: val })}
              trackColor={{ false: theme.dark ? 'rgba(255,255,255,0.22)' : '#C9D0DB', true: theme.primary }}
              thumbColor="#ffffff"
            />
          </View>
        </View>

        <View style={[styles.securityFooterBanner, { backgroundColor: '#ede9fe', marginTop: 14 }]}>
          <AppIcon name="shield-check" size={20} color={theme.primary} />
          <Text style={[styles.securityFooterText, { color: theme.primary }]}>
            App Lock keeps others out of the app on this phone. Your PIN is never included in backups or synced.
          </Text>
        </View>
        <PinSetupModal
          visible={pinSetupMode !== null}
          mode={pinSetupMode || 'create'}
          storedPin={state.securityPin}
          onCancel={() => setPinSetupMode(null)}
          onComplete={pinHash => {
            setAppLockPin(pinHash);
            setPinSetupMode(null);
          }}
        />
      </SettingsSheet>

      {/* APPEARANCE SHEET */}
      <SettingsSheet title="Themes & appearance" visible={activeSheet === 'appearance'} onClose={() => setActiveSheet(null)}>
        <Text style={[styles.sheetSectionTitle, { color: theme.text }]}>Choose a theme</Text>
        <Text style={[styles.sheetSubtitle, { color: theme.muted }]}>Select your preferred color theme</Text>

        <View style={styles.themeGrid2x2}>
          {themeList.map(t => {
            const isSelected = (state.theme || 'light') === t.id;
            return (
              <TouchableOpacity
                key={t.id}
                onPress={() => patch({ theme: t.id })}
                style={[
                  styles.themeCardBox,
                  {
                    backgroundColor: t.previewBg,
                    borderColor: isSelected ? theme.primary : '#e2e8f0',
                    borderWidth: isSelected ? 2.5 : 1,
                  },
                ]}
                activeOpacity={0.85}
              >
                <View style={[styles.themeMiniBanner, { backgroundColor: t.heroColor }]}>
                  <View style={styles.themeMiniPill} />
                  <View style={styles.themeMiniPillSmall} />
                </View>

                <View style={styles.themeCardFooter}>
                  <Text style={[styles.themeLabelText, { color: t.textColor }]}>{t.label}</Text>
                  {isSelected && (
                    <View style={[styles.themeSelectedCircle, { backgroundColor: theme.primary }]}>
                      <AppIcon name="check" size={11} color="#ffffff" />
                    </View>
                  )}
                </View>
              </TouchableOpacity>
            );
          })}
        </View>

        <View style={[styles.menuCard, { backgroundColor: theme.surfaceAlt, borderColor: theme.border, marginTop: 16 }]}>
          <View style={styles.menuRow}>
            <View style={styles.menuTextCol}>
              <Text style={[styles.menuRowTitle, { color: theme.text }]}>Compact mode</Text>
              <Text style={[styles.menuRowSub, { color: theme.muted }]}>More content in less space</Text>
            </View>
            <Switch
              value={Boolean(state.compactMode)}
              onValueChange={val => patch({ compactMode: val })}
              trackColor={{ false: theme.dark ? 'rgba(255,255,255,0.22)' : '#C9D0DB', true: theme.primary }}
              thumbColor="#ffffff"
            />
          </View>
        </View>
      </SettingsSheet>

      {/* BACKUP SHEET */}
      <SettingsSheet title="Backup & restore" visible={activeSheet === 'backup'} onClose={() => setActiveSheet(null)}>
        <Text style={[styles.sheetSubtitle, { color: theme.muted, marginBottom: 12 }]}>
          Export your records as a backup file or restore one. Backups are plain text, so keep them private. Your PIN and API key are not included.
        </Text>
        <View style={{ gap: 14 }}>
          {/* Groq API Key Input */}
          <View style={[styles.securityCard, { backgroundColor: theme.surfaceAlt, borderColor: theme.border, gap: 8 }]}>
            <Text style={[styles.secTitle, { color: theme.text }]}>Groq voice key</Text>
            <Text style={[styles.secSub, { color: theme.muted }]}>Use your own Groq API key for voice entry.</Text>
            <TextInput
              style={[styles.backupOutput, { color: theme.text, backgroundColor: theme.surface, borderColor: theme.borderSoft, minHeight: 40 }]}
              value={state.groqKey}
              onChangeText={v => patch({ groqKey: v })}
              placeholder="Paste Groq API key (gsk_...)"
              placeholderTextColor={theme.muted}
              secureTextEntry
            />
          </View>

          <View style={[styles.securityCard, { backgroundColor: theme.surfaceAlt, borderColor: theme.border, gap: 8 }]}>
            <Text style={[styles.secTitle, { color: theme.text }]}>Export data</Text>
            <Text style={[styles.secSub, { color: theme.muted }]}>Make a JSON backup of all your entries, budgets, loans and settings.</Text>
            <TouchableOpacity onPress={buildBackup} style={[styles.backupBtn, { backgroundColor: theme.primary }]} activeOpacity={0.85}>
              <AppIcon name="download" size={15} color="#ffffff" />
              <Text style={styles.backupBtnText}>Make & copy backup</Text>
            </TouchableOpacity>
            {backupText.length > 0 && (
              <TextInput
                style={[styles.backupOutput, { color: theme.text, backgroundColor: theme.surface, borderColor: theme.borderSoft }]}
                value={backupText}
                multiline
                editable={false}
                numberOfLines={4}
              />
            )}
          </View>

          <View style={[styles.securityCard, { backgroundColor: theme.surfaceAlt, borderColor: theme.border, gap: 8 }]}>
            <Text style={[styles.secTitle, { color: theme.text }]}>Import or restore</Text>
            <Text style={[styles.secSub, { color: theme.muted }]}>Paste a Daily Hisab backup below to bring your records back.</Text>
            <TextInput
              style={[styles.backupOutput, { color: theme.text, backgroundColor: theme.surface, borderColor: theme.borderSoft, minHeight: 80 }]}
              value={importText}
              onChangeText={setImportText}
              placeholder="Paste JSON backup text here..."
              placeholderTextColor={theme.muted}
              multiline
            />
            <TouchableOpacity onPress={importBackup} style={[styles.backupBtn, { backgroundColor: theme.success }]} activeOpacity={0.85}>
              <AppIcon name="upload" size={15} color="#ffffff" />
              <Text style={styles.backupBtnText}>Restore from backup</Text>
            </TouchableOpacity>
          </View>
        </View>
      </SettingsSheet>
    </View>
  );
});

function SettingsSheet({
  title,
  visible,
  onClose,
  children,
}: {
  title: string;
  visible: boolean;
  onClose: () => void;
  children: React.ReactNode;
}) {
  const theme = useAppTheme();
  const sheetBottomPadding = useSheetBottomPadding();
  return (
    <Modal visible={visible} transparent statusBarTranslucent navigationBarTranslucent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView
        behavior="padding"
        style={styles.sheetRoot}
      >
        <Pressable style={styles.sheetBackdrop} onPress={onClose} />
        <View style={[styles.sheet, { paddingBottom: sheetBottomPadding, backgroundColor: theme.surface, borderColor: theme.border }]}>
          <View style={[styles.sheetHandle, { backgroundColor: theme.border }]} />
          <View style={styles.sheetHead}>
            <Text style={[styles.sheetTitle, { color: theme.text }]}>{title}</Text>
            <TouchableOpacity onPress={onClose} style={styles.sheetCloseBtn} activeOpacity={0.8}>
              <AppIcon name="close" size={14} color={theme.text} />
            </TouchableOpacity>
          </View>
          <ScrollView
            style={{ flexShrink: 1 }}
            contentContainerStyle={[styles.sheetContent, { paddingBottom: 36 }]}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
            showsVerticalScrollIndicator={false}
          >
            {children}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
