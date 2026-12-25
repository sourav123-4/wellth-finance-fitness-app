import React, { useMemo, useState } from 'react';
import { Alert, Modal, ScrollView, StyleSheet, View } from 'react-native';
import { Text, TextInput } from '../AppText';
import { TouchableOpacity } from '../Touchable';
import { KeyboardAvoidingView } from '../KeyboardAvoidingView';
import { useFitnessApp } from '../../navigation/FitnessAppContext';
import { AppTheme, useAppTheme } from '../../theme/appTheme';
import type { CustomFood } from '../../types/fitness';

import { AppIcon } from '../AppIcon';
/** Numbers to start the form from, e.g. a meal the AI just read. */
export type MyFoodDraft = Partial<Pick<CustomFood, 'name' | 'servingLabel' | 'servingGrams' | 'calories' | 'protein' | 'carbs' | 'fats'>>;

/**
 * The person's own foods as chips under "What did you eat?": tap one to log it, long-press to
 * change or delete it, and "+ My food" to save a new one with your own calories.
 */
export function MyFoodsSection({ onUse, disabled }: { onUse: (name: string) => void; disabled?: boolean }) {
  const theme = useAppTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);
  const { customFoods, deleteCustomFood } = useFitnessApp();
  const [editing, setEditing] = useState<CustomFood | MyFoodDraft | null>(null);

  const ask = (food: CustomFood) =>
    Alert.alert(food.name, `${food.servingLabel} (${food.servingGrams} g) · ${food.calories} kcal · ${food.protein} g protein`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => deleteCustomFood(food.id) },
      { text: 'Change', onPress: () => setEditing(food) },
    ]);

  return (
    <View>
      <Text style={styles.heading}>My foods</Text>
      <Text style={styles.hint}>
        {customFoods.length
          ? 'Tap to log one. Typing its name in a meal uses your numbers too. Hold to change it.'
          : 'Save foods you eat often with your own calories, and typed meals use your numbers.'}
      </Text>
      <View style={styles.row}>
        {customFoods.map(food => (
          <TouchableOpacity
            key={food.id}
            style={styles.chip}
            disabled={disabled}
            onPress={() => onUse(food.name)}
            onLongPress={() => ask(food)}
            accessibilityLabel={`${food.name}, ${food.calories} kcal per ${food.servingLabel}`}
          >
            <Text style={styles.chipText}>{food.name}</Text>
            <Text style={styles.chipSub}>{food.calories} kcal</Text>
          </TouchableOpacity>
        ))}
        <TouchableOpacity style={[styles.chip, styles.addChip]} onPress={() => setEditing({})} accessibilityLabel="Add my food">
          <AppIcon name="plus" size={14} color={theme.primary} />
          <Text style={[styles.chipText, { color: theme.primary }]}>My food</Text>
        </TouchableOpacity>
      </View>
      <MyFoodForm visible={!!editing} initial={editing || {}} onClose={() => setEditing(null)} />
    </View>
  );
}

const FIELDS = [
  ['calories', 'Calories (kcal)'],
  ['protein', 'Protein (g)'],
  ['carbs', 'Carbs (g)'],
  ['fats', 'Fat (g)'],
] as const;

/** Add or change one of the person's own foods. */
export function MyFoodForm({ visible, initial, onClose }: { visible: boolean; initial: CustomFood | MyFoodDraft; onClose: () => void }) {
  const theme = useAppTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);
  const { saveCustomFood } = useFitnessApp();
  const [form, setForm] = useState<Record<string, string>>({});
  const [openedFor, setOpenedFor] = useState<unknown>(null);
  // Fill the form each time it opens for a different food.
  if (visible && openedFor !== initial) {
    setOpenedFor(initial);
    const v = (n?: number) => (n || n === 0 ? String(n) : '');
    setForm({
      name: initial.name || '',
      servingLabel: initial.servingLabel || '1 serving',
      servingGrams: v(initial.servingGrams) || '100',
      calories: v(initial.calories),
      protein: v(initial.protein),
      carbs: v(initial.carbs),
      fats: v(initial.fats),
    });
  }
  const num = (key: string) => Number(String(form[key] || '').replace(/[^0-9.]/g, '')) || 0;

  const save = () => {
    if (!form.name?.trim() || !(num('calories') > 0)) {
      Alert.alert('Missing details', 'Enter a name and the calories in one serving.');
      return;
    }
    const fromMacros = num('protein') * 4 + num('carbs') * 4 + num('fats') * 9;
    if (fromMacros > 0 && Math.abs(fromMacros - num('calories')) / num('calories') > 0.35) {
      Alert.alert(
        'Check the numbers',
        `Protein, carbs and fat add up to about ${Math.round(fromMacros)} kcal, but calories say ${num('calories')}. Save anyway?`,
        [{ text: 'Fix', style: 'cancel' }, { text: 'Save', onPress: finish }],
      );
      return;
    }
    finish();
  };
  const finish = () => {
    saveCustomFood({
      id: 'id' in initial ? initial.id : undefined,
      name: form.name,
      servingLabel: form.servingLabel || '1 serving',
      servingGrams: num('servingGrams') || 100,
      calories: num('calories'),
      protein: num('protein'),
      carbs: num('carbs'),
      fats: num('fats'),
    });
    onClose();
  };

  const field = (key: string, label: string, numeric = true, placeholder = '') => (
    <View style={styles.field} key={key}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        style={styles.input}
        value={form[key] || ''}
        onChangeText={text => setForm(f => ({ ...f, [key]: text }))}
        keyboardType={numeric ? 'decimal-pad' : 'default'}
        placeholder={placeholder}
        placeholderTextColor={theme.subtle}
        maxLength={numeric ? 7 : 60}
      />
    </View>
  );

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView style={styles.backdrop}>
        <View style={styles.sheet}>
          <Text style={styles.title}>{'id' in initial ? 'Change my food' : 'Save my food'}</Text>
          <ScrollView keyboardShouldPersistTaps="handled">
            {field('name', 'Name (what you type)', false, "e.g. maa's chicken curry")}
            <View style={styles.pair}>
              {field('servingLabel', 'One serving is', false, '1 bowl')}
              {field('servingGrams', 'Weighs (g)')}
            </View>
            <Text style={styles.hint}>Numbers for one serving, from the packet or a recipe app.</Text>
            <View style={styles.grid}>{FIELDS.map(([key, label]) => field(key, label))}</View>
            <View style={styles.buttons}>
              <TouchableOpacity style={[styles.button, { backgroundColor: theme.surfaceAlt }]} onPress={onClose}>
                <Text style={[styles.buttonText, { color: theme.muted }]}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.button, { backgroundColor: theme.primary }]} onPress={save}>
                <Text style={[styles.buttonText, { color: theme.primaryText }]}>Save</Text>
              </TouchableOpacity>
            </View>
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const makeStyles = (t: AppTheme) =>
  StyleSheet.create({
    heading: { color: t.text, fontSize: 15, fontWeight: '800', marginTop: 16, marginBottom: 4 },
    hint: { color: t.subtle, fontSize: 12, marginBottom: 10, lineHeight: 17 },
    row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    chip: { backgroundColor: t.surface, paddingHorizontal: 13, paddingVertical: 8, borderRadius: 14, borderWidth: 1, borderColor: t.border },
    addChip: { borderStyle: 'dashed', borderColor: t.primary, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4 },
    chipText: { color: t.text, fontSize: 13, fontWeight: '700' },
    chipSub: { color: t.subtle, fontSize: 11, marginTop: 1 },
    backdrop: { flex: 1, backgroundColor: 'rgba(5, 8, 16, 0.6)', justifyContent: 'flex-end' },
    sheet: { backgroundColor: t.bg, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, maxHeight: '90%' },
    title: { color: t.text, fontSize: 19, fontWeight: '800', marginBottom: 12 },
    field: { flex: 1, minWidth: '45%', marginBottom: 10 },
    label: { color: t.muted, fontSize: 12, fontWeight: '700', marginBottom: 5 },
    input: { backgroundColor: t.input, color: t.text, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10, fontSize: 15 },
    pair: { flexDirection: 'row', gap: 10 },
    grid: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 10 },
    buttons: { flexDirection: 'row', gap: 10, marginTop: 8 },
    button: { flex: 1, borderRadius: 14, paddingVertical: 13, alignItems: 'center' },
    buttonText: { fontSize: 15, fontWeight: '800' },
  });
