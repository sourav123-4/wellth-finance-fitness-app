import React from 'react';
import { Alert, View } from 'react-native';
import { Text } from '../../components/AppText';
import { TouchableOpacity } from '../../components/Touchable';
import { AppIcon } from '../../components/AppIcon';
import { money } from '../../components/UI';
import { Transaction } from '../../types';
import { TransactionRowCard } from '../hisab/TransactionRowCard';
import { styles } from '../DashboardScreen.styles';

export type RecentTransactionsProps = {
  theme: import('../../theme/appTheme').AppTheme;
  transactionsToDisplay: import('../../types/index').Transaction[];
  onOpenTab: ((tab: import('../../types/index').Tab) => void) | undefined;
  state: import('../../types/index').HisabState;
  editTransaction: ((tx: import('../../types/index').Transaction) => void) | undefined;
  removeTransaction: (id: string, opts?: { silent?: boolean }) => void;
};

export function RecentTransactions({ theme, transactionsToDisplay, onOpenTab, state, editTransaction, removeTransaction }: RecentTransactionsProps) {
  return (
    <View
      style={[
        styles.sectionCard,
        {
          backgroundColor: theme.surface,
          borderColor: theme.borderSoft || theme.border,
        },
      ]}
    >
      <View style={styles.ledgerHeaderRow}>
        <View>
          <Text style={[styles.cardTitle, { color: theme.text }]}>
            Recent entries
          </Text>
          <Text style={[styles.cardHeaderSub, { color: theme.subtle }]}>
            {transactionsToDisplay.length > 0 ? 'Your latest 5 · tap one to edit' : 'Nothing added yet'}
          </Text>
        </View>
        <TouchableOpacity
          onPress={() => onOpenTab?.('hisab')}
          style={[
            styles.viewAllPillBtn,
            {
              backgroundColor: theme.primarySoft,
              borderColor: theme.primarySoft,
            },
          ]}
          activeOpacity={0.7}
          accessibilityRole="button"
          accessibilityLabel="View all entries"
        >
          <Text
            style={[
              styles.viewAllPillText,
              { color: theme.primary },
            ]}
          >
            View all
          </Text>
          <AppIcon
            name="arrow-right"
            size={11}
            color={theme.primary}
          />
        </TouchableOpacity>
      </View>
    
      {/* Transactions List (Top 5): the same rows as Hisab, with the date under each amount */}
      {transactionsToDisplay.length === 0 ? (
        <View style={{ paddingVertical: 24, alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ color: theme.subtle, fontSize: 13, fontWeight: '600' }}>
            Entries you add show up here
          </Text>
        </View>
      ) : (
        <View>
          {transactionsToDisplay.slice(0, 5).map((tx, idx) => (
            <TransactionRowCard
              key={tx.id || idx}
              tx={tx}
              currency={state.currency}
              theme={theme}
              showDivider={idx > 0}
              showDate
              onEdit={entry => (editTransaction ? editTransaction(entry) : onOpenTab?.('hisab'))}
              onDelete={entry =>
                Alert.alert('Delete entry', `Delete "${entry.title}" (${money(entry.amount, state.currency)})?`, [
                  { text: 'Cancel', style: 'cancel' },
                  { text: 'Delete', style: 'destructive', onPress: () => removeTransaction(entry.id) },
                ])
              }
            />
          ))}
        </View>
      )}
    </View>
  );
}
