import React, { useCallback, useEffect, useState } from 'react';
import { Alert, AppState, Platform, View } from 'react-native';
import { Text } from '../../components/AppText';
import { TouchableOpacity } from '../../components/Touchable';
import { AppIcon } from '../../components/AppIcon';
import { useAppTheme } from '../../theme/appTheme';
import { bankAlertsAvailable, bankAlertsEnabled, openBankAlertSettings } from '../../../modules/bank-alerts/src';
import { styles } from '../BudgetsScreen.styles';

/**
 * Turns on reading payment alerts from bank, card and UPI apps (Android notification access). The
 * payments found wait on the Hisab page to be added or skipped.
 */
export function BankAlertsRow() {
  const theme = useAppTheme();
  const [on, setOn] = useState(bankAlertsEnabled);
  const refresh = useCallback(() => setOn(bankAlertsEnabled()), []);
  useEffect(() => {
    const sub = AppState.addEventListener('change', s => s === 'active' && refresh());
    return () => sub.remove();
  }, [refresh]);

  if (Platform.OS !== 'android' || !bankAlertsAvailable) return null;

  const press = () => {
    Alert.alert(
      on ? 'Payments from bank alerts' : 'Add payments from bank alerts?',
      on
        ? 'Wellth reads payment alerts from your bank, card and UPI apps. New payments wait on the Hisab page for you to add or skip. To stop, turn off Wellth in the next screen.'
        : 'Wellth will read payment alerts from your bank, card and UPI apps (for example "Rs 350 debited… to Swiggy"). Only alerts with an amount are kept, they stay on this phone, and nothing is added until you tap Add on the Hisab page.\n\nIn the next screen, turn on Wellth.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: on ? 'Open settings' : 'Turn on', onPress: openBankAlertSettings },
      ],
    );
  };

  return (
    <>
      <View style={[styles.rowDivider, { backgroundColor: theme.borderSoft }]} />
      <TouchableOpacity style={styles.menuRow} onPress={press} activeOpacity={0.7}>
        <View style={[styles.menuIconWrap, { backgroundColor: theme.successSoft }]}>
          <AppIcon name="bell" size={17} color={theme.success} />
        </View>
        <View style={styles.menuTextCol}>
          <Text style={[styles.menuRowTitle, { color: theme.text }]}>Payments from bank alerts</Text>
          <Text style={[styles.menuRowSub, { color: theme.muted }]}>
            {on ? 'On · new payments wait on the Hisab page' : 'Off · add UPI and card payments without typing'}
          </Text>
        </View>
        <AppIcon name="chevron-right" size={16} color={theme.muted} />
      </TouchableOpacity>
    </>
  );
}
