import React, { useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';
import { Text } from '../../components/AppText';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { TouchableOpacity } from '../../components/Touchable';
import { money } from '../../components/UI';
import { findSubscriptions, SubscriptionGuess } from '../../utils/moneyNudges';
import { ordinal } from '../../utils/fastFormat';
import type { HisabPatch, HisabState } from '../../types';
import type { AppTheme } from '../../theme/appTheme';

const DISMISSED_KEY = 'wellth.subscriptions.dismissed.v1';
const newId = () => `${Date.now()}-${Math.random().toString(16).slice(2)}`;

/**
 * Payments that repeat every month but are not saved as recurring yet (Netflix, a phone recharge),
 * with "Add" to save one and "Not a bill" to stop suggesting it. Added rules only remind; they do
 * not add entries by themselves, since the payment is usually recorded from the bank alert.
 */
export function SubscriptionSuggestions({ theme, state, patch }: { theme: AppTheme; state: HisabState; patch?: HisabPatch }) {
  const [dismissed, setDismissed] = useState<Set<string> | null>(null);
  useEffect(() => {
    AsyncStorage.getItem(DISMISSED_KEY)
      .then(raw => setDismissed(new Set(JSON.parse(raw || '[]'))))
      .catch(() => setDismissed(new Set()));
  }, []);
  const found = useMemo(
    () => (dismissed ? findSubscriptions(state.transactions, state.recurringRules, new Date(), dismissed) : []),
    [state.transactions, state.recurringRules, dismissed],
  );
  if (!found.length || !patch) return null;

  const dismiss = (g: SubscriptionGuess) => {
    const next = new Set(dismissed);
    next.add(g.key);
    setDismissed(next);
    AsyncStorage.setItem(DISMISSED_KEY, JSON.stringify([...next].slice(-200))).catch(() => undefined);
  };
  const add = (g: SubscriptionGuess) => {
    patch(current => ({
      recurringRules: [{
        id: newId(), title: g.title, amount: g.amount, category: g.category && g.category !== 'Others' ? g.category : 'Bills',
        type: 'expense', paymentMethod: g.paymentMethod || 'UPI', frequency: 'monthly', dayOfMonth: g.dayOfMonth, active: true, autoAdd: false,
      }, ...current.recurringRules],
    }));
  };

  return (
    <View style={{ borderWidth: 1, borderColor: theme.accentSoft, backgroundColor: theme.primarySoft, borderRadius: 16, padding: 14, marginBottom: 14, gap: 10 }}>
      <Text style={{ color: theme.text, fontSize: 15, fontWeight: '800' }}>Looks like a monthly payment</Text>
      <Text style={{ color: theme.muted, fontSize: 12.5 }}>Save it to get a reminder before it is due. Nothing is added by itself.</Text>
      {found.slice(0, 4).map(g => (
        <View key={g.key} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <View style={{ flex: 1 }}>
            <Text style={{ color: theme.text, fontSize: 14, fontWeight: '700' }} numberOfLines={1}>{g.title}</Text>
            <Text style={{ color: theme.muted, fontSize: 12 }}>
              {money(g.amount, state.currency)} · around the {ordinal(g.dayOfMonth)} · {g.months} months
            </Text>
          </View>
          <TouchableOpacity onPress={() => dismiss(g)} style={{ paddingHorizontal: 10, paddingVertical: 7 }} accessibilityLabel={`${g.title} is not a monthly bill`}>
            <Text style={{ color: theme.muted, fontSize: 12.5, fontWeight: '700' }}>Not a bill</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={() => add(g)} style={{ backgroundColor: theme.primary, paddingHorizontal: 14, paddingVertical: 7, borderRadius: 10 }} accessibilityLabel={`Save ${g.title} as monthly`}>
            <Text style={{ color: '#ffffff', fontSize: 12.5, fontWeight: '800' }}>Add</Text>
          </TouchableOpacity>
        </View>
      ))}
    </View>
  );
}
