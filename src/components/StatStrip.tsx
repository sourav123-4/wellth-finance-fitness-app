import React from 'react';
import { StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import { Text } from './AppText';
import { useAppTheme } from '../theme/appTheme';
import { AppIcon, IconName } from './AppIcon';
import { TouchableOpacity } from './Touchable';

export type StatItem = {
  label: string;
  value: string;
  /** Small line under the label. */
  sub?: string;
  icon?: IconName;
  /** Icon colour; defaults to the theme's primary. */
  tint?: string;
  /** Only when the colour means something (money to receive or to pay). */
  valueColor?: string;
  /** Makes the number a button, e.g. a filter. */
  onPress?: () => void;
  /** Highlighted, e.g. the filter that is on. */
  selected?: boolean;
};

/** A few key numbers in one card, split by thin lines: calmer than a separate box for each number.
 *  It has no outer margin; the screen spaces it like its other cards. */
export function StatStrip({ items, style }: { items: StatItem[]; style?: StyleProp<ViewStyle> }) {
  const theme = useAppTheme();
  return (
    <View style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.borderSoft }, style]}>
      {items.map((item, i) => {
        const tint = item.tint || theme.primary;
        const label = `${item.label}: ${item.value}${item.sub ? `, ${item.sub}` : ''}`;
        const content = (
          <>
            {item.icon ? (
              <View style={[styles.icon, { backgroundColor: `${tint}1f` }]}>
                <AppIcon name={item.icon} size={15} color={tint} />
              </View>
            ) : null}
            <Text style={[styles.value, { color: item.valueColor || theme.text }]} numberOfLines={1} adjustsFontSizeToFit>
              {item.value}
            </Text>
            <Text style={[styles.label, { color: item.selected ? tint : theme.muted }]} numberOfLines={1}>
              {item.label}
            </Text>
            {item.sub ? (
              <Text style={[styles.sub, { color: theme.subtle }]} numberOfLines={1}>
                {item.sub}
              </Text>
            ) : null}
          </>
        );
        return (
          <React.Fragment key={item.label}>
            {i > 0 ? <View style={[styles.divider, { backgroundColor: theme.border }]} /> : null}
            {item.onPress ? (
              <TouchableOpacity
                style={[styles.col, styles.pressable, item.selected && { backgroundColor: `${tint}17` }]}
                onPress={item.onPress}
                activeOpacity={0.7}
                accessibilityRole="button"
                accessibilityState={{ selected: Boolean(item.selected) }}
                accessibilityLabel={label}
              >
                {content}
              </TouchableOpacity>
            ) : (
              <View style={styles.col} accessible accessibilityLabel={label}>
                {content}
              </View>
            )}
          </React.Fragment>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { flexDirection: 'row', borderWidth: 1, borderRadius: 18, paddingVertical: 14, paddingHorizontal: 4 },
  divider: { width: StyleSheet.hairlineWidth, marginVertical: 6 },
  col: { flex: 1, minWidth: 0, alignItems: 'center', paddingHorizontal: 6 },
  // A tappable number gets a soft rounded highlight that reaches into the card's padding.
  pressable: { borderRadius: 14, paddingVertical: 8, marginVertical: -8, marginHorizontal: 2 },
  icon: { width: 30, height: 30, borderRadius: 10, alignItems: 'center', justifyContent: 'center', marginBottom: 8 },
  value: { fontSize: 17, fontWeight: '800', fontVariant: ['tabular-nums'] },
  label: { fontSize: 11.5, fontWeight: '700', marginTop: 2 },
  sub: { fontSize: 11, marginTop: 1 },
});
