import React from 'react';
import { depositInfo } from '../../utils/depositMath';
import { FD_CATEGORY, LIC_CATEGORY, licPremiumPlan, paymentsFor, PPF_CATEGORY, PREMIUM_EVERY, RD_CATEGORY, SAVINGS_BOX_CATEGORY } from '../../utils/investmentEntry';
import { Modal, ScrollView, View } from 'react-native';
import { Text } from '../../components/AppText';
import { TouchableOpacity } from '../../components/Touchable';
import { KeyboardAvoidingView } from '../../components/KeyboardAvoidingView';
import { Button, Field, money } from '../../components/UI';
import { AppIcon } from '../../components/AppIcon';
import { formatMonthLabel, formatRecordDate, localDateISO } from '../../utils/date';
import { DatePickerField } from '../../components/DatePickerField';
import { styles } from '../InvestmentsScreen.styles';

export type InvestmentFormModalProps = {
  addModalVisible: boolean;
  setAddModalVisible: React.Dispatch<React.SetStateAction<boolean>>;
  sheetBottomPadding: number;
  theme: import('../../theme/appTheme').AppTheme;
  editingInvId: string | null;
  invForm: { name: string; platform: string; category: string; type: string; status: "active" | "completed"; currentValue: string; totalInvested: string; monthlySip: string; notes: string; deductNow: boolean; interestRate: string; tenureMonths: string; targetAmount: string; premium: string; premiumEvery: number; sumAssured: string; startDate: string; premiumsFrom: string; addMissing: boolean; };
  pickCategory: (cat: string) => void;
  setInvForm: React.Dispatch<React.SetStateAction<{ name: string; platform: string; category: string; type: string; status: "active" | "completed"; currentValue: string; totalInvested: string; monthlySip: string; notes: string; deductNow: boolean; interestRate: string; tenureMonths: string; targetAmount: string; premium: string; premiumEvery: number; sumAssured: string; startDate: string; premiumsFrom: string; addMissing: boolean; }>>;
  isBox: boolean;
  isFD: boolean;
  isRD: boolean;
  /** An LIC policy: premium, how often, sum assured. */
  isLic: boolean;
  state: import('../../types/index').HisabState;
  handleSaveInvestment: () => void;
};

export function InvestmentFormModal({ addModalVisible, setAddModalVisible, sheetBottomPadding, theme, editingInvId, invForm, pickCategory, setInvForm, isBox, isFD, isRD, isLic, state, handleSaveInvestment }: InvestmentFormModalProps) {
  // LIC: the premiums due since the money started being paid, and which are already in Daily Hisab.
  const editingInv = editingInvId ? state.investments.find(i => i.id === editingInvId) : undefined;
  const licPlan = (form: InvestmentFormModalProps['invForm']) => {
    const premium = parseFloat(form.premium) || 0;
    if (!(premium > 0) || !(form.startDate || form.premiumsFrom)) return null;
    const plan = licPremiumPlan(
      { startDate: form.startDate, premiumsFrom: form.premiumsFrom || undefined, premium, premiumEvery: form.premiumEvery },
      editingInv ? paymentsFor(editingInv.id, state.transactions) : [],
      localDateISO(),
    );
    return plan.count > 0 ? plan : null;
  };
  /** A date change fills in what has been paid. */
  const withPaid = (next: InvestmentFormModalProps['invForm']) => {
    const worked = licPlan(next);
    return worked ? { ...next, totalInvested: String(worked.total) } : next;
  };
  const plan = isLic ? licPlan(invForm) : null;
  const paidMatches = plan ? Math.round(parseFloat(invForm.totalInvested) || 0) === plan.total : true;
  const missing = editingInv && plan ? plan.missing : [];
  const monthOf = (date: string) => formatMonthLabel(date.slice(0, 7));
  return (
    <Modal
      visible={addModalVisible}
      animationType="slide"
      transparent
      statusBarTranslucent navigationBarTranslucent
      onRequestClose={() => setAddModalVisible(false)}
    >
      <KeyboardAvoidingView
        behavior="padding"
        style={styles.modalOverlay}
      >
        <TouchableOpacity
          style={styles.modalBackdrop}
          activeOpacity={1}
          onPress={() => setAddModalVisible(false)}
        />
        <View
          style={[
            styles.modalSheet,
            {
              paddingBottom: sheetBottomPadding, backgroundColor: theme.surface,
              borderColor: theme.borderSoft || theme.border,
            },
          ]}
        >
          <View style={styles.modalHandleBar} />
    
          <View style={styles.modalHeader}>
            <View>
              <Text style={[styles.modalTitle, { color: theme.text }]}>
                {editingInvId ? 'Edit investment' : 'Add investment or SIP'}
              </Text>
              <Text style={[styles.modalSub, { color: theme.subtle }]}>
                Track your stock, mutual fund, LIC policy, or monthly SIP
              </Text>
            </View>
            <TouchableOpacity
              onPress={() => setAddModalVisible(false)}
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
            keyboardDismissMode="on-drag"
          >
              {/* Category Selection Chips */}
              <View style={styles.modalSection}>
                <Text style={[styles.modalFieldLabel, { color: theme.muted }]}>Category</Text>
                <View style={styles.categoryChipsRow}>
                  {[FD_CATEGORY, RD_CATEGORY, LIC_CATEGORY, SAVINGS_BOX_CATEGORY, 'Mutual Fund', 'Equity / Stocks', PPF_CATEGORY, 'Gold / Crypto', 'IPO', 'Derivatives'].map(cat => {
                    const sel = invForm.category === cat;
                    return (
                      <TouchableOpacity
                        key={cat}
                        onPress={() => pickCategory(cat)}
                        style={[
                          styles.categorySelectChip,
                          sel
                            ? { backgroundColor: theme.primary, borderColor: theme.primary }
                            : { backgroundColor: theme.surfaceAlt || 'rgba(148, 163, 184, 0.08)', borderColor: theme.borderSoft || theme.border },
                        ]}
                        activeOpacity={0.7}
                      >
                        <Text
                          style={[
                            styles.categorySelectChipText,
                            { color: sel ? '#ffffff' : theme.text, fontWeight: sel ? '800' : '500' },
                          ]}
                        >
                          {cat}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>
    
              {/* Asset Name Field */}
              <Field
                label={isLic ? 'Policy name *' : 'Asset or fund name *'}
                value={invForm.name}
                onChangeText={v => setInvForm({ ...invForm, name: v })}
                placeholder={isLic ? 'e.g. Jeevan Anand, Jeevan Labh...' : 'e.g. Parag Parikh Flexi Cap, Tata Motors...'}
                autoFocus
              />

              {/* LIC policy: premium, how often it is paid, what is paid so far and the sum assured */}
              {isLic ? (
                <>
                  <Field
                    label="Premium (₹) *"
                    value={invForm.premium}
                    onChangeText={v => setInvForm({ ...invForm, premium: v })}
                    placeholder="e.g. 12000"
                    keyboardType="decimal-pad"
                  />
                  <View style={styles.modalSection}>
                    <Text style={[styles.modalFieldLabel, { color: theme.muted }]}>Paid every</Text>
                    <View style={styles.categoryChipsRow}>
                      {PREMIUM_EVERY.map(m => {
                        const sel = invForm.premiumEvery === m;
                        return (
                          <TouchableOpacity
                            key={m}
                            onPress={() => setInvForm({ ...invForm, premiumEvery: m })}
                            style={[
                              styles.categorySelectChip,
                              sel
                                ? { backgroundColor: theme.primary, borderColor: theme.primary }
                                : { backgroundColor: theme.surfaceAlt, borderColor: theme.borderSoft || theme.border },
                            ]}
                            activeOpacity={0.7}
                            accessibilityState={{ selected: sel }}
                          >
                            <Text style={[styles.categorySelectChipText, { color: sel ? '#ffffff' : theme.text, fontWeight: sel ? '800' : '500' }]}>
                              {m === 1 ? 'Month' : m === 12 ? 'Year' : `${m} months`}
                            </Text>
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                  </View>
                  <DatePickerField
                    label="Policy start date"
                    value={invForm.startDate}
                    placeholder="Date of commencement"
                    onChange={date => setInvForm(withPaid({ ...invForm, startDate: date }))}
                  />
                  <DatePickerField
                    label="Premiums paid from"
                    value={invForm.premiumsFrom}
                    placeholder="Same as the start date"
                    onChange={date => setInvForm(withPaid({ ...invForm, premiumsFrom: date }))}
                  />
                  {plan ? (
                    <View style={[styles.licSinceRow, { backgroundColor: theme.surfaceAlt, borderColor: theme.borderSoft || theme.border }]}>
                      <Text style={[styles.licSinceText, { color: theme.muted }]}>
                        {plan.count} {plan.count === 1 ? 'premium' : 'premiums'} from {monthOf(invForm.premiumsFrom || invForm.startDate)}
                        {plan.recorded > 0 ? ` (${plan.recorded} in Daily Hisab)` : ''}
                        {' · '}
                        <Text style={{ color: theme.text, fontWeight: '800' }}>{money(plan.total, state.currency)}</Text>
                      </Text>
                      {!paidMatches ? (
                        <TouchableOpacity
                          onPress={() => setInvForm({ ...invForm, totalInvested: String(plan.total) })}
                          style={[styles.licSinceBtn, { backgroundColor: theme.primary }]}
                          activeOpacity={0.8}
                          accessibilityRole="button"
                          accessibilityLabel={`Use ${money(plan.total, state.currency)} as paid so far`}
                        >
                          <Text style={styles.licSinceBtnText}>Use This</Text>
                        </TouchableOpacity>
                      ) : null}
                    </View>
                  ) : null}
                  <View style={styles.twoColsRow}>
                    <View style={{ flex: 1 }}>
                      <Field
                        label="Paid so far (₹)"
                        value={invForm.totalInvested}
                        onChangeText={v => setInvForm({ ...invForm, totalInvested: v })}
                        placeholder="All premiums"
                        keyboardType="decimal-pad"
                      />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Field
                        label="Sum assured (₹)"
                        value={invForm.sumAssured}
                        onChangeText={v => setInvForm({ ...invForm, sumAssured: v })}
                        placeholder="Optional"
                        keyboardType="decimal-pad"
                      />
                    </View>
                  </View>
                  {missing.length > 0 ? (
                    <TouchableOpacity
                      onPress={() => setInvForm(invForm.addMissing ? { ...invForm, addMissing: false } : { ...withPaid(invForm), addMissing: true })}
                      activeOpacity={0.8}
                      accessibilityRole="switch"
                      accessibilityState={{ checked: invForm.addMissing }}
                      style={[styles.deductRow, { backgroundColor: invForm.addMissing ? theme.primarySoft : theme.surfaceAlt, borderColor: invForm.addMissing ? theme.primary : theme.borderSoft }]}
                    >
                      <View style={{ flex: 1 }}>
                        <Text style={[styles.deductTitle, { color: theme.text }]}>Add missing premiums to Daily Hisab</Text>
                        <Text style={[styles.deductSub, { color: theme.muted }]}>
                          {invForm.addMissing
                            ? `${missing.length} ${missing.length === 1 ? 'entry' : 'entries'} (${money(missing.length * (parseFloat(invForm.premium) || 0), state.currency)}) on their due dates, ${monthOf(missing[0])}${missing.length > 1 ? ` to ${monthOf(missing[missing.length - 1])}` : ''}. They show as invested in those months; only a premium due this month comes out of your balance.`
                            : `${missing.length} ${missing.length === 1 ? 'premium' : 'premiums'} from ${monthOf(missing[0])}${missing.length > 1 ? ` to ${monthOf(missing[missing.length - 1])}` : ''} ${missing.length === 1 ? "isn't" : "aren't"} in Daily Hisab. Turn on to add them.`}
                        </Text>
                      </View>
                      <View style={[styles.deductToggle, { backgroundColor: invForm.addMissing ? theme.primary : theme.border }]}>
                        <View style={[styles.deductKnob, { alignSelf: invForm.addMissing ? 'flex-end' : 'flex-start' }]} />
                      </View>
                    </TouchableOpacity>
                  ) : null}
                </>
              ) : null}
    
              {/* Platform Selector Chips (a savings box is kept at home, an LIC policy is with LIC) */}
              {!isBox && !isLic ? (
              <View style={styles.modalSection}>
                <Text style={[styles.modalFieldLabel, { color: theme.muted }]}>Platform</Text>
                <View style={styles.categoryChipsRow}>
                  {['Groww', 'Zerodha', 'SBI MF', 'Upstox', 'Angel One', 'IndMoney'].map(plat => {
                    const sel = invForm.platform === plat;
                    return (
                      <TouchableOpacity
                        key={plat}
                        onPress={() => setInvForm({ ...invForm, platform: plat })}
                        style={[
                          styles.categorySelectChip,
                          sel
                            ? { backgroundColor: theme.primary, borderColor: theme.primary }
                            : { backgroundColor: theme.surfaceAlt || 'rgba(148, 163, 184, 0.08)', borderColor: theme.borderSoft || theme.border },
                        ]}
                        activeOpacity={0.7}
                      >
                        <Text
                          style={[
                            styles.categorySelectChipText,
                            { color: sel ? '#ffffff' : theme.text, fontWeight: sel ? '800' : '500' },
                          ]}
                        >
                          {plat}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>
              ) : null}
    
              {/* Savings box: money to put in now, and what it is for */}
              {isBox ? (
                <View style={styles.twoColsRow}>
                  {!editingInvId ? (
                    <View style={{ flex: 1 }}>
                      <Field
                        label="Put in now (₹)"
                        value={invForm.totalInvested}
                        onChangeText={v => setInvForm({ ...invForm, totalInvested: v })}
                        placeholder="e.g. 5000"
                        keyboardType="decimal-pad"
                      />
                    </View>
                  ) : null}
                  <View style={{ flex: 1 }}>
                    <Field
                      label="Target (₹, optional)"
                      value={invForm.targetAmount}
                      onChangeText={v => setInvForm({ ...invForm, targetAmount: v })}
                      placeholder="e.g. 50000"
                      keyboardType="decimal-pad"
                    />
                  </View>
                </View>
              ) : null}
              {isBox && editingInvId ? (
                <Text style={{ color: theme.muted, fontSize: 12, lineHeight: 17, marginBottom: 8 }}>
                  To change the money inside, use + Add money or Take out on the box.
                </Text>
              ) : null}
    
              {/* Current Value and Total Invested (2 Cols) */}
              {!isBox && !isLic ? (
              <View style={styles.twoColsRow}>
                <View style={{ flex: 1 }}>
                  <Field
                    label={invForm.status === 'completed' ? 'Amount taken out (₹) *' : isFD ? 'Value today / maturity (₹)' : isRD ? 'Value today (₹)' : 'Current value (₹) *'}
                    value={invForm.currentValue}
                    onChangeText={v => setInvForm({ ...invForm, currentValue: v })}
                    placeholder="0.00"
                    keyboardType="decimal-pad"
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Field
                    label={isFD ? 'Deposit amount (₹) *' : isRD ? 'Deposited so far (₹)' : 'Total invested (₹)'}
                    value={invForm.totalInvested}
                    onChangeText={v => setInvForm({ ...invForm, totalInvested: v })}
                    placeholder="0.00"
                    keyboardType="decimal-pad"
                  />
                </View>
              </View>
              ) : null}
    
              {/* Monthly SIP / RD deposit (an FD is one deposit, so it has none) */}
              {!isFD && !isBox && !isLic ? (
              <Field
                label={isRD ? 'Monthly RD deposit (₹) *' : 'Monthly SIP (₹, optional)'}
                value={invForm.monthlySip}
                onChangeText={v => setInvForm({ ...invForm, monthlySip: v })}
                placeholder={isRD ? 'e.g. 2000' : '0.00 (leave 0 if not a recurring SIP)'}
                keyboardType="decimal-pad"
              />
              ) : null}
    
              {/* Quick Presets */}
              {!isFD && !isBox && !isLic ? (
              <View style={styles.quickPresetsRow}>
                {['500', '1000', '2500', '5000'].map(amt => (
                  <TouchableOpacity
                    key={amt}
                    onPress={() => setInvForm({ ...invForm, monthlySip: amt })}
                    style={[
                      styles.quickPresetChip,
                      {
                        backgroundColor: theme.surfaceAlt || 'rgba(148, 163, 184, 0.08)',
                        borderColor: theme.borderSoft || theme.border,
                      },
                    ]}
                  >
                    <Text style={[styles.quickPresetText, { color: theme.text }]}>
                      +₹{amt} {isRD ? 'RD' : 'SIP'}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
              ) : null}
    
              {/* FD / RD: interest rate and tenure, with the maturity worked out */}
              {isFD || isRD ? (
                <>
                  <View style={styles.twoColsRow}>
                    <View style={{ flex: 1 }}>
                      <Field
                        label="Interest rate (% a year)"
                        value={invForm.interestRate}
                        onChangeText={v => setInvForm({ ...invForm, interestRate: v })}
                        placeholder="e.g. 7.1"
                        keyboardType="decimal-pad"
                      />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Field
                        label="Tenure (months)"
                        value={invForm.tenureMonths}
                        onChangeText={v => setInvForm({ ...invForm, tenureMonths: v })}
                        placeholder="e.g. 12"
                        keyboardType="number-pad"
                      />
                    </View>
                  </View>
                  <View style={styles.quickPresetsRow}>
                    {[6, 12, 24, 36, 60].map(m => (
                      <TouchableOpacity
                        key={m}
                        onPress={() => setInvForm({ ...invForm, tenureMonths: String(m) })}
                        style={[styles.quickPresetChip, { backgroundColor: invForm.tenureMonths === String(m) ? theme.primarySoft : theme.surfaceAlt, borderColor: invForm.tenureMonths === String(m) ? theme.primary : theme.borderSoft }]}
                      >
                        <Text style={[styles.quickPresetText, { color: theme.text }]}>{m >= 12 && m % 12 === 0 ? `${m / 12} yr` : `${m} mo`}</Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                  {(() => {
                    const preview = depositInfo(
                      {
                        id: 'preview',
                        name: invForm.name,
                        category: invForm.category,
                        type: invForm.type,
                        monthlySip: parseFloat(invForm.monthlySip) || 0,
                        totalInvested: parseFloat(invForm.totalInvested) || (isRD ? parseFloat(invForm.monthlySip) || 0 : 0),
                        currentValue: 0,
                        platform: '',
                        startDate: localDateISO(),
                        interestRate: parseFloat(invForm.interestRate) || 0,
                        tenureMonths: Math.round(parseFloat(invForm.tenureMonths) || 0),
                      },
                      localDateISO(),
                    );
                    if (!preview) return null;
                    return (
                      <View style={[styles.maturityBox, { backgroundColor: theme.successSoft, borderColor: theme.success }]}>
                        <Text style={[styles.maturityLabel, { color: theme.muted }]}>At maturity · {formatRecordDate(preview.maturityDate).label}</Text>
                        <Text style={[styles.maturityValue, { color: theme.text }]}>{money(preview.maturityValue, state.currency)}</Text>
                        <Text style={[styles.maturitySub, { color: theme.success }]}>+ {money(preview.interestToMaturity, state.currency)} interest</Text>
                      </View>
                    );
                  })()}
                </>
              ) : null}
    
              {/* Take the money from the balance (new investments only) */}
              {!editingInvId ? (
                <TouchableOpacity
                  onPress={() => setInvForm({ ...invForm, deductNow: !invForm.deductNow })}
                  activeOpacity={0.8}
                  accessibilityRole="switch"
                  accessibilityState={{ checked: invForm.deductNow }}
                  style={[styles.deductRow, { backgroundColor: invForm.deductNow ? theme.primarySoft : theme.surfaceAlt, borderColor: invForm.deductNow ? theme.primary : theme.borderSoft }]}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.deductTitle, { color: theme.text }]}>Take this from my balance</Text>
                    <Text style={[styles.deductSub, { color: theme.muted }]}>
                      {invForm.deductNow
                        ? `${isRD ? 'The first deposit' : isLic ? 'Paid so far' : 'The amount'} is recorded today as an investment, so it comes out of this month's money and your balance.`
                        : 'Off: only tracks the holding (for money invested before you used the app).'}
                    </Text>
                  </View>
                  <View style={[styles.deductToggle, { backgroundColor: invForm.deductNow ? theme.primary : theme.border }]}>
                    <View style={[styles.deductKnob, { alignSelf: invForm.deductNow ? 'flex-end' : 'flex-start' }]} />
                  </View>
                </TouchableOpacity>
              ) : null}
    
              {/* Investment Status (Active vs Completed / All Done) */}
              <View style={styles.modalSection}>
                <Text style={[styles.modalFieldLabel, { color: theme.muted }]}>Status</Text>
                <View style={styles.categoryChipsRow}>
                  {[
                    { key: 'active', label: 'Active' },
                    { key: 'completed', label: 'Done' },
                  ].map(st => {
                    const sel = (invForm.status || 'active') === st.key;
                    return (
                      <TouchableOpacity
                        key={st.key}
                        onPress={() => setInvForm({ ...invForm, status: st.key as any })}
                        style={[
                          styles.categorySelectChip,
                          sel
                            ? { backgroundColor: st.key === 'completed' ? theme.success : theme.primary, borderColor: st.key === 'completed' ? theme.success : theme.primary }
                            : { backgroundColor: theme.surfaceAlt || 'rgba(148, 163, 184, 0.08)', borderColor: theme.borderSoft || theme.border },
                        ]}
                        activeOpacity={0.7}
                      >
                        <Text
                          style={[
                            styles.categorySelectChipText,
                            { color: sel ? '#ffffff' : theme.text, fontWeight: sel ? '800' : '500' },
                          ]}
                        >
                          {st.label}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
                {invForm.status === 'completed' && !isBox ? (
                  <Text style={[styles.doneHint, { color: theme.muted }]}>
                    Done means it has finished and the money is taken out: it leaves your portfolio total and only its profit is shown.
                    {isLic ? '' : ' Enter what you got back as the amount taken out.'}
                  </Text>
                ) : null}
                {invForm.status === 'completed' && isLic ? (
                  <Field
                    label="Amount received (₹)"
                    value={invForm.currentValue}
                    onChangeText={v => setInvForm({ ...invForm, currentValue: v })}
                    placeholder="At maturity or surrender"
                    keyboardType="decimal-pad"
                  />
                ) : null}
              </View>
    
              {/* Modal Footer Save Button */}
              <View style={{ marginTop: 16, marginBottom: 24 }}>
                <Button
                  label={editingInvId ? 'Save changes' : 'Save investment'}
                  onPress={handleSaveInvestment}
                  tone="primary"
                />
              </View>
            </ScrollView>
          </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
