import React from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Text, TextInput } from '../../components/AppText';
import { TouchableOpacity } from '../../components/Touchable';
import { KeyboardAvoidingView } from '../../components/KeyboardAvoidingView';
import { AppIcon, IconName } from '../../components/AppIcon';
import { Button, DatePickerField, Field, SelectField } from '../../components/UI';
import { groupIN } from '../../utils/fastFormat';
import { styles } from '../HisabScreen.styles';

export type HisabEntryModalProps = {
  manualModalVisible: boolean;
  cancelManualEdit: () => void;
  setManualModalVisible: React.Dispatch<React.SetStateAction<boolean>>;
  sheetBottomPadding: number;
  theme: import('../../theme/appTheme').AppTheme;
  form: any;
  manual: any;
  setManual: (manual: any) => void;
  categories: string[];
  paymentMethods: string[];
  saveManual: () => boolean | void;
  setPhonePeModalOpen: (open: boolean) => void;
  /** Deletes the entry being edited (after asking). Shown only while editing. */
  onDeleteEditing?: () => void;
};

type EntryType = 'expense' | 'income' | 'emi';

const TYPES: { key: EntryType; label: string; icon: IconName }[] = [
  { key: 'expense', label: 'Expense', icon: 'arrow-down' },
  { key: 'income', label: 'Income', icon: 'arrow-up' },
  { key: 'emi', label: 'EMI / Bill', icon: 'loans' },
];

// Five, so they fit on one line under the amount.
const QUICK_AMOUNTS = [100, 500, 1000, 2000, 5000];

export function HisabEntryModal({ manualModalVisible, cancelManualEdit, setManualModalVisible, sheetBottomPadding, theme, form, manual, setManual, categories, paymentMethods, saveManual, setPhonePeModalOpen, onDeleteEditing }: HisabEntryModalProps) {
  const editing = Boolean(form.editingTxId);
  const type: EntryType = manual.type || 'expense';
  const tone = (t: EntryType) =>
    t === 'income'
      ? { color: theme.success, soft: theme.successSoft }
      : t === 'emi'
        ? { color: theme.warning, soft: theme.warningSoft }
        : { color: theme.danger, soft: theme.dangerSoft };
  const current = tone(type);

  const close = () => {
    cancelManualEdit();
    setManualModalVisible(false);
  };

  return (
    <Modal
      visible={manualModalVisible}
      animationType="slide"
      transparent
      statusBarTranslucent navigationBarTranslucent
      onRequestClose={close}
    >
      <KeyboardAvoidingView
        behavior="padding"
        style={styles.modalBackdrop}
      >
        <Pressable style={styles.modalBackdropPressable} onPress={close} />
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
            <View style={{ flex: 1 }}>
              <Text style={[entryStyles.title, { color: theme.text }]}>
                {editing ? 'Edit entry' : 'Add entry'}
              </Text>
              <Text style={[styles.modalSub, { color: theme.subtle }]}>
                {editing ? 'Change the amount, category or date' : 'Money in or out, saved to your Hisab'}
              </Text>
            </View>
            <TouchableOpacity
              onPress={close}
              style={[styles.modalCloseBtn, { backgroundColor: theme.surfaceAlt }]}
              accessibilityLabel="Close"
            >
              <AppIcon name="close" size={14} color={theme.text} />
            </TouchableOpacity>
          </View>

          <ScrollView
            showsVerticalScrollIndicator={false}
            style={{ flexShrink: 1 }}
            contentContainerStyle={{ paddingBottom: 36, paddingTop: 4 }}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
          >
            {/* Expense / Income / EMI */}
            <View style={[entryStyles.typeRow, { backgroundColor: theme.surfaceAlt }]} accessibilityRole="tablist">
              {TYPES.map(t => {
                const active = type === t.key;
                const c = tone(t.key);
                return (
                  <TouchableOpacity
                    key={t.key}
                    onPress={() => setManual({ ...manual, type: t.key })}
                    style={[
                      entryStyles.typeBtn,
                      active && { backgroundColor: theme.surface, borderColor: c.color },
                    ]}
                    activeOpacity={0.8}
                    accessibilityRole="tab"
                    accessibilityState={{ selected: active }}
                  >
                    <AppIcon name={t.icon} size={13} color={active ? c.color : theme.subtle} />
                    <Text style={[entryStyles.typeText, { color: active ? c.color : theme.muted }]}>{t.label}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {type === 'emi' && !editing ? (
              <View style={{ marginBottom: 12 }}>
                <View style={styles.typeSelectorRow}>
                  {([
                    { bought: false, label: 'Monthly EMI paid' },
                    { bought: true, label: 'Bought on EMI' },
                  ] as const).map(opt => {
                    const active = !!manual.emiBought === opt.bought;
                    return (
                      <TouchableOpacity
                        key={opt.label}
                        onPress={() => setManual({ ...manual, emiBought: opt.bought })}
                        style={[
                          styles.typePillBtn,
                          active
                            ? { backgroundColor: theme.primarySoft, borderColor: theme.primary }
                            : { backgroundColor: theme.surfaceAlt, borderColor: theme.border },
                        ]}
                        activeOpacity={0.8}
                        accessibilityRole="button"
                        accessibilityState={{ selected: active }}
                      >
                        <Text style={[styles.typePillText, { color: active ? theme.primary : theme.text, fontWeight: active ? '800' : '600' }]}>
                          {opt.label}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
                <Text style={{ color: theme.subtle, fontSize: 12, lineHeight: 17 }}>
                  {manual.emiBought
                    ? 'Nothing is cut now. It is added to Loans & EMIs, and each monthly EMI is cut when you pay it.'
                    : 'This month\'s EMI left your bank: it is cut from your balance and lowers that loan.'}
                </Text>
              </View>
            ) : null}

            {/* The amount, large, with quick top-ups */}
            <View style={[entryStyles.amountCard, { backgroundColor: current.soft }]}>
              <Text style={[entryStyles.amountLabel, { color: theme.muted }]}>Amount</Text>
              <View style={entryStyles.amountRow}>
                <Text style={[entryStyles.amountCurrency, { color: current.color }]}>₹</Text>
                <TextInput
                  value={manual.amount?.toString() || ''}
                  onChangeText={(v: string) => setManual({ ...manual, amount: v })}
                  placeholder="0"
                  placeholderTextColor={theme.subtle}
                  keyboardType="decimal-pad"
                  returnKeyType="done"
                  autoFocus={!editing}
                  style={[entryStyles.amountInput, { color: theme.text }]}
                  accessibilityLabel="Amount in rupees"
                />
              </View>
              <View style={entryStyles.quickRow}>
                {QUICK_AMOUNTS.map(amt => (
                  <TouchableOpacity
                    key={amt}
                    onPress={() => {
                      const now = Number(manual.amount) || 0;
                      setManual({ ...manual, amount: (now + amt).toString() });
                    }}
                    style={[entryStyles.quickChip, { backgroundColor: theme.surface }]}
                    activeOpacity={0.7}
                    accessibilityLabel={`Add ${amt} rupees`}
                  >
                    <Text style={[entryStyles.quickChipText, { color: theme.text }]}>+₹{groupIN(amt)}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            <Field
              label="What was it for?"
              value={manual.title}
              onChangeText={(v: string) => setManual({ ...manual, title: v })}
              placeholder="e.g. Room rent, tea, groceries"
            />

            {type === 'emi' && manual.emiBought && !editing ? (
              <Field
                label="Number of months (optional)"
                value={manual.emiMonths || ''}
                onChangeText={(v: string) => setManual({ ...manual, emiMonths: v.replace(/[^0-9]/g, '') })}
                placeholder="e.g. 6, 12"
                keyboardType="number-pad"
              />
            ) : null}

            <View style={entryStyles.twoCol}>
              <View style={entryStyles.col}>
                <SelectField
                  label="Category"
                  value={manual.category || categories[0] || 'Food'}
                  options={categories}
                  onChange={(v: string) => setManual({ ...manual, category: v })}
                />
              </View>
              <View style={entryStyles.col}>
                <SelectField
                  label="Paid with"
                  value={manual.paymentMethod || paymentMethods[0] || 'UPI'}
                  options={paymentMethods}
                  onChange={(v: string) => setManual({ ...manual, paymentMethod: v })}
                />
              </View>
            </View>
            {manual.paymentMethod === 'Credit Card' && type !== 'income' && !(type === 'emi' && manual.emiBought) ? (
              <Text style={{ color: theme.subtle, fontSize: 12, lineHeight: 17, marginTop: 2, marginBottom: 8 }}>
                Added to the card's dues in Loans & EMIs, not cut from your balance. Name the bank (e.g. "IDFC") in the title or notes to pick the card.
              </Text>
            ) : null}

            <DatePickerField
              label="Date"
              value={manual.date}
              onChange={(v: string) => setManual({ ...manual, date: v })}
            />

            <View style={{ height: 8 }} />
            <Field
              label="Notes (optional)"
              value={manual.notes || ''}
              onChangeText={(v: string) => setManual({ ...manual, notes: v })}
              placeholder="Anything to remember about it"
            />

            <View style={{ height: 10 }} />

            <Button
              label={editing ? 'Update Entry' : 'Save Entry'}
              icon="check"
              onPress={() => {
                const saved = saveManual();
                if (saved !== false) {
                  setManualModalVisible(false);
                }
              }}
            />

            {editing ? (
              onDeleteEditing ? (
                <TouchableOpacity
                  style={[styles.deleteEntryBtn, { borderColor: theme.dangerSoft, backgroundColor: theme.dangerSoft }]}
                  onPress={onDeleteEditing}
                  activeOpacity={0.75}
                  accessibilityRole="button"
                  accessibilityLabel="Delete this entry"
                >
                  <AppIcon name="trash" size={15} color={theme.danger} />
                  <Text style={[styles.deleteEntryBtnText, { color: theme.danger }]}>Delete entry</Text>
                </TouchableOpacity>
              ) : null
            ) : (
              <TouchableOpacity
                style={[entryStyles.upiBtn, { borderColor: theme.primary }]}
                onPress={() => {
                  setManualModalVisible(false);
                  setPhonePeModalOpen(true);
                }}
                activeOpacity={0.8}
                accessibilityRole="button"
              >
                <AppIcon name="scan" size={15} color={theme.primary} />
                <Text style={[entryStyles.upiBtnText, { color: theme.primary }]}>Pay by UPI & Save</Text>
              </TouchableOpacity>
            )}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const entryStyles = StyleSheet.create({
  title: {
    fontSize: 18,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  typeRow: {
    flexDirection: 'row',
    borderRadius: 14,
    padding: 4,
    gap: 4,
    marginBottom: 12,
  },
  typeBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 9,
    borderRadius: 11,
    borderWidth: 1.5,
    borderColor: 'transparent',
  },
  typeText: {
    fontSize: 13,
    fontWeight: '800',
  },
  amountCard: {
    borderRadius: 18,
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 14,
    marginBottom: 14,
  },
  amountLabel: {
    fontSize: 12.5,
    fontWeight: '700',
  },
  amountRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 2,
  },
  amountCurrency: {
    fontSize: 30,
    fontWeight: '800',
  },
  amountInput: {
    flex: 1,
    fontSize: 34,
    fontWeight: '800',
    letterSpacing: -0.5,
    paddingVertical: 4,
    fontVariant: ['tabular-nums'],
  },
  quickRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 6,
  },
  quickChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
  },
  quickChipText: {
    fontSize: 12,
    fontWeight: '700',
  },
  twoCol: {
    flexDirection: 'row',
    gap: 10,
  },
  col: {
    flex: 1,
    minWidth: 0,
  },
  upiBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderWidth: 1.5,
    borderRadius: 14,
    paddingVertical: 13,
    marginTop: 10,
  },
  upiBtnText: {
    fontSize: 14,
    fontWeight: '800',
  },
});
