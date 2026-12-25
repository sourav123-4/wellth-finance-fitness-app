import React, { useCallback, useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import { Text } from '../../components/AppText';
import Swipeable from 'react-native-gesture-handler/Swipeable';
import { AppIcon, IconName } from '../../components/AppIcon';
import { TouchableOpacity } from '../../components/Touchable';
import { money } from '../../components/UI';
import { Transaction } from '../../types';
import { formatRecordDate } from '../../utils/date';
import { haptic } from '../../utils/haptics';
import { styles } from '../HisabScreen.styles';

/** Categories that share colours with a group but get their own line icon. */
const ICON_BY_CATEGORY: Record<string, IconName> = {
  emi: 'emi',
  rent: 'building',
  'savings box': 'wallet',
  stocks: 'stocks',
  'equity / stocks': 'stocks',
  trading: 'trading',
  'f&o trading': 'trading',
};

/** Colours and line icon for a category (the emoji is kept for plain-text places such as exports). */
export function getCategoryVisual(category: string, type: string, isDark: boolean) {
  const visual = baseCategoryVisual(category, type, isDark);
  const own = type !== 'transfer' && type !== 'income' ? ICON_BY_CATEGORY[(category || '').trim().toLowerCase()] : undefined;
  return { ...visual, icon: (own || visual.icon) as IconName };
}

function baseCategoryVisual(category: string, type: string, isDark: boolean) {
  const isIncome =
    type === 'income' ||
    category?.toLowerCase() === 'income' ||
    category?.toLowerCase() === 'salary';

  // A credit card bill paid from the bank: money moved, not spent.
  if (type === 'transfer') {
    return {
      icon: 'exchange',
      emoji: '💳',
      bg: isDark ? '#16213A' : '#EEF2FF',
      color: isDark ? '#A5B4FC' : '#4F46E5',
      border: isDark ? '#312E81' : '#C7D2FE',
      pillBg: isDark ? '#1E1B4B' : '#E0E7FF',
      pillColor: isDark ? '#C7D2FE' : '#3730A3',
      amountColor: isDark ? '#A5B4FC' : '#4F46E5',
    };
  }

  if (isIncome) {
    return {
      icon: 'income',
      emoji: '💰',
      bg: isDark ? '#062d1f' : '#dcfce7',
      color: isDark ? '#34d399' : '#15803d',
      border: isDark ? '#047857' : '#bbf7d0',
      pillBg: isDark ? '#064e3b' : '#dcfce7',
      pillColor: isDark ? '#a7f3d0' : '#15803d',
      amountColor: isDark ? '#34d399' : '#16a34a',
    };
  }

  switch (category?.toLowerCase()) {
    case 'bills':
    case 'rent':
    case 'utilities':
    case 'emi':
      return {
        icon: 'bills',
        emoji: '⚡',
        bg: isDark ? '#2a0c04' : '#fff7ed',
        color: isDark ? '#fb923c' : '#ea580c',
        border: isDark ? '#7c2d12' : '#fed7aa',
        pillBg: isDark ? '#431407' : '#ffedd5',
        pillColor: isDark ? '#fdba74' : '#c2410c',
        amountColor: isDark ? '#fb7185' : '#e11d48',
      };
    case 'food':
    case 'dining':
    case 'grocery':
    case 'lunch':
    case 'tea':
      return {
        icon: 'food',
        emoji: '🍽',
        bg: isDark ? '#3b0716' : '#fff1f2',
        color: isDark ? '#fb7185' : '#e11d48',
        border: isDark ? '#881337' : '#fecdd3',
        pillBg: isDark ? '#4c0519' : '#ffe4e6',
        pillColor: isDark ? '#fda4af' : '#be123c',
        amountColor: isDark ? '#fb7185' : '#e11d48',
      };
    case 'transport':
    case 'fuel':
    case 'travel':
    case 'auto':
    case 'bus':
      return {
        icon: 'transport',
        emoji: '⛽',
        bg: isDark ? '#0c2233' : '#e0f2fe',
        color: isDark ? '#38bdf8' : '#0284c7',
        border: isDark ? '#0369a1' : '#bae6fd',
        pillBg: isDark ? '#082f49' : '#e0f2fe',
        pillColor: isDark ? '#7dd3fc' : '#0369a1',
        amountColor: isDark ? '#fb7185' : '#e11d48',
      };
    case 'shopping':
    case 'clothes':
    case 'mart':
      return {
        icon: 'shopping',
        emoji: '🛍',
        bg: isDark ? '#280d38' : '#fae8ff',
        color: isDark ? '#c084fc' : '#9333ea',
        border: isDark ? '#6b21a8' : '#f5d0fe',
        pillBg: isDark ? '#3b0764' : '#fdf4ff',
        pillColor: isDark ? '#e9d5ff' : '#9333ea',
        amountColor: isDark ? '#fb7185' : '#e11d48',
      };
    case 'health':
    case 'medical':
    case 'medicine':
      return {
        icon: 'health',
        emoji: '✚',
        bg: isDark ? '#250e38' : '#f3e8ff',
        color: isDark ? '#c084fc' : '#7e22ce',
        border: isDark ? '#581c87' : '#e9d5ff',
        pillBg: isDark ? '#3b0764' : '#f3e8ff',
        pillColor: isDark ? '#d8b4fe' : '#7e22ce',
        amountColor: isDark ? '#fb7185' : '#e11d48',
      };
    case 'invest':
    case 'investment':
    case 'mutual fund':
    case 'savings box':
    case 'stocks':
    case 'equity / stocks':
    case 'trading':
    case 'f&o trading':
      return {
        icon: 'invest',
        emoji: '📈',
        bg: isDark ? '#110e38' : '#eef2ff',
        color: isDark ? '#818cf8' : '#4f46e5',
        border: isDark ? '#312e81' : '#c7d2fe',
        pillBg: isDark ? '#1e1b4b' : '#e0e7ff',
        pillColor: isDark ? '#a5b4fc' : '#3730a3',
        amountColor: isDark ? '#a5b4fc' : '#6366f1',
      };
    case 'entertainment':
    case 'movies':
      return {
        icon: 'entertainment',
        emoji: '🎬',
        bg: isDark ? '#2b1d05' : '#fefce8',
        color: isDark ? '#facc15' : '#ca8a04',
        border: isDark ? '#854d0e' : '#fef08a',
        pillBg: isDark ? '#422006' : '#fef9c3',
        pillColor: isDark ? '#fde68a' : '#a16207',
        amountColor: isDark ? '#fb7185' : '#e11d48',
      };
    default:
      return {
        icon: 'general',
        emoji: '🏷',
        bg: isDark ? '#0f172a' : '#f8fafc',
        color: isDark ? '#94a3b8' : '#64748b',
        border: isDark ? '#334155' : '#e2e8f0',
        pillBg: isDark ? '#1e293b' : '#f1f5f9',
        pillColor: isDark ? '#cbd5e1' : '#475569',
        amountColor: isDark ? '#fb7185' : '#e11d48',
      };
  }
}

/** Ids are `${Date.now()}-…`: an entry made in the last few seconds slides in when it first shows. */
function isFresh(id?: string) {
  const made = Number(String(id || '').split('-')[0]);
  return made > 1e12 && Date.now() - made < 4000;
}

/** Fades and slides a just-added entry into place; any other row draws as is. */
function FreshIn({ fresh, children }: { fresh: boolean; children: React.ReactNode }) {
  const [anim] = React.useState(() => new Animated.Value(fresh ? 0 : 1));
  useEffect(() => {
    if (!fresh) return;
    Animated.timing(anim, { toValue: 1, duration: 320, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, [anim, fresh]);
  if (!fresh) return <>{children}</>;
  return (
    <Animated.View style={{ opacity: anim, transform: [{ translateY: anim.interpolate({ inputRange: [0, 1], outputRange: [-8, 0] }) }] }}>
      {children}
    </Animated.View>
  );
}

/** The one row whose swipe actions are showing, so opening another closes it. */
let openSwipeRow: Swipeable | null = null;

/** The title as shown: the first letter in capitals ("groceries" → "Groceries"), the rest as typed. */
export function displayTitle(title: string) {
  const t = (title || '').trim();
  return t ? t.charAt(0).toUpperCase() + t.slice(1) : 'Entry';
}

const noteWords = (s: string) => (s || '').toLowerCase().replace(/[₹,]/g, '').split(/[^a-z0-9.]+/).filter(Boolean);

/**
 * The note worth showing under an entry. A typed or spoken entry keeps the whole line as its note
 * ("500 swiggy hdfc card" for "Swiggy hdfc card"): that only repeats the row, so it is left out.
 */
export function rowNote(tx: Pick<Transaction, 'title' | 'notes' | 'amount'>) {
  const note = (tx.notes || '').trim();
  // Notes the app writes itself say nothing the row does not already show.
  if (!note || /^paid when the investment was added$/i.test(note)) return '';
  const words = noteWords(note);
  const title = noteWords(tx.title).filter(w => !/^\d/.test(w));
  const hasAmount = words.some(w => Number(w) === tx.amount);
  const hasTitle = title.length > 0 && title.every(w => words.includes(w));
  const sameText = words.filter(w => !/^\d/.test(w)).join(' ') === title.join(' ');
  return sameText || (hasAmount && hasTitle) ? '' : note;
}

/** EMIs and loan repayments, whether saved with the EMI type or just the EMI category. */
export const isEmiTx = (t: Transaction) => t.type === 'emi' || t.category?.trim().toLowerCase() === 'emi';

export const TransactionRowCard = React.memo(function TransactionRowCard({
  tx,
  currency,
  theme,
  onEdit,
  onDelete,
  showDivider = false,
  showDate = false,
  swipeable = false,
}: {
  tx: Transaction;
  currency: string;
  theme: any;
  onEdit: (tx: Transaction) => void;
  onDelete: (tx: Transaction) => void;
  /** A hairline above the row, for every row after the first in a group. */
  showDivider?: boolean;
  /** The date under the amount, for lists without day headings. */
  showDate?: boolean;
  /** Swipe left to show Edit and Delete. The row then draws its own background and side padding. */
  swipeable?: boolean;
}) {
  const visual = getCategoryVisual(tx.category, tx.type, !!theme.dark);
  const isIncome = visual.icon === 'income';
  const isTransfer = tx.type === 'transfer';
  // Each kind of money has its own colour: spends red, EMIs amber, investments indigo,
  // money coming in green and a transfer (card bill paid from the bank) grey.
  const sign = isIncome ? '+' : isTransfer ? '' : '−';
  const amountColor = isIncome
    ? theme.success
    : isTransfer
    ? theme.muted
    : tx.type === 'investment'
    ? (theme.dark ? '#a5b4fc' : '#4f46e5')
    : isEmiTx(tx)
    ? theme.warning
    : theme.danger;
  const amount = money(tx.amount, currency);
  const title = displayTitle(tx.title);
  const note = rowNote(tx);

  const swipeRef = useRef<Swipeable>(null);
  const isOpen = useRef(false);
  useEffect(
    () => () => {
      if (openSwipeRow && openSwipeRow === swipeRef.current) openSwipeRow = null;
    },
    [],
  );

  // With the actions showing, a tap on the row just closes them.
  const handlePress = useCallback(() => {
    if (isOpen.current) {
      swipeRef.current?.close();
      return;
    }
    onEdit(tx);
  }, [onEdit, tx]);

  const label = `${title}, ${sign === '−' ? 'minus ' : sign === '+' ? 'plus ' : ''}${amount}, ${isTransfer ? 'transfer' : tx.category}${tx.paymentMethod ? `, ${tx.paymentMethod}` : ''}`;

  // One clean line per entry: tap to edit, swipe left (or hold) to delete.
  const row = (
    <TouchableOpacity
      activeOpacity={0.6}
      onPress={handlePress}
      onLongPress={() => onDelete(tx)}
      delayLongPress={450}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={swipeable ? 'Opens the entry to edit. Swipe left or hold to delete.' : 'Opens the entry to edit or delete. Hold to delete.'}
      accessibilityActions={[{ name: 'delete', label: 'Delete' }]}
      onAccessibilityAction={e => {
        if (e.nativeEvent.actionName === 'delete') onDelete(tx);
      }}
      style={styles.txRow}
    >
      <View style={[styles.txAvatarCircle, { backgroundColor: visual.bg }]}>
        <AppIcon name={visual.icon} size={19} color={visual.color} />
      </View>

      <View style={[styles.txBody, showDivider ? { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: theme.border } : null]}>
        <View style={styles.txLine}>
          <Text style={[styles.ledgerTitleText, { color: theme.text }]} numberOfLines={2}>
            {title}
          </Text>
          <Text style={[styles.ledgerAmountText, { color: amountColor }]} numberOfLines={1}>
            {sign}
            {amount}
          </Text>
        </View>
        <View style={styles.txLine}>
          <Text style={[styles.txMetaText, { color: theme.muted }]} numberOfLines={1}>
            {isTransfer ? 'Transfer' : tx.category}
            {note ? <Text style={{ color: theme.subtle }}>{`  ·  ${note}`}</Text> : null}
          </Text>
          <Text style={[styles.txDateText, { color: theme.subtle }]} numberOfLines={1}>
            {showDate ? formatRecordDate(tx.date).label : tx.paymentMethod}
          </Text>
        </View>
      </View>
    </TouchableOpacity>
  );

  const fresh = isFresh(tx.id);
  if (!swipeable) return <FreshIn fresh={fresh}>{row}</FreshIn>;

  const renderRightActions = () => (
    <View style={styles.swipeActions}>
      <TouchableOpacity
        style={[styles.swipeAction, { backgroundColor: theme.primary }]}
        onPress={() => {
          swipeRef.current?.close();
          onEdit(tx);
        }}
        accessibilityRole="button"
        accessibilityLabel={`Edit ${tx.title}`}
      >
        <AppIcon name="edit" size={18} color="#ffffff" />
        <Text style={styles.swipeActionText}>Edit</Text>
      </TouchableOpacity>
      <TouchableOpacity
        style={[styles.swipeAction, { backgroundColor: theme.danger }]}
        onPress={() => {
          swipeRef.current?.close();
          onDelete(tx);
        }}
        accessibilityRole="button"
        accessibilityLabel={`Delete ${tx.title}`}
      >
        <AppIcon name="trash" size={18} color="#ffffff" />
        <Text style={styles.swipeActionText}>Delete</Text>
      </TouchableOpacity>
    </View>
  );

  return (
    <FreshIn fresh={fresh}>
      <Swipeable
        ref={swipeRef}
        friction={2}
        rightThreshold={44}
        overshootRight={false}
        renderRightActions={renderRightActions}
        onSwipeableWillOpen={() => {
          haptic.gesture();
          isOpen.current = true;
          if (openSwipeRow && openSwipeRow !== swipeRef.current) openSwipeRow.close();
          openSwipeRow = swipeRef.current;
        }}
        onSwipeableWillClose={() => {
          isOpen.current = false;
          if (openSwipeRow === swipeRef.current) openSwipeRow = null;
        }}
      >
        <View style={[styles.swipeRowSurface, { backgroundColor: theme.surface }]}>{row}</View>
      </Swipeable>
    </FreshIn>
  );
});
