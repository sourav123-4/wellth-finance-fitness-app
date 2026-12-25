import { useEffect, useRef } from 'react';
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { LedgerSummary } from '../utils/ledger';
import type { Transaction } from '../types';
import { localMonthISO } from '../utils/date';
import { buildWidgetSnapshot, WIDGET_SNAPSHOT_KEY } from './widgetSnapshot';
import { refreshMoneyWidget } from './refreshMoneyWidget';

/**
 * Keeps the home screen widget in step with the records: a second after they change (and on each
 * new day), the numbers are saved for the widget and any widget on the home screen is redrawn.
 */
export function useHomeWidgetSync(opts: {
  loaded: boolean;
  ledger: LedgerSummary;
  transactions: Transaction[];
  currency: string;
  locked: boolean;
  todayISO: string;
}) {
  const { loaded, ledger, transactions, currency, locked, todayISO } = opts;
  const lastRef = useRef('');
  useEffect(() => {
    if (Platform.OS !== 'android' || !loaded) return;
    const timer = setTimeout(() => {
      const snapshot = buildWidgetSnapshot(ledger, transactions, { currency, month: localMonthISO(), day: todayISO, locked });
      const json = JSON.stringify(snapshot);
      if (json === lastRef.current) return;
      lastRef.current = json;
      AsyncStorage.setItem(WIDGET_SNAPSHOT_KEY, json)
        .then(() => refreshMoneyWidget(snapshot, todayISO))
        .catch(() => {});
    }, 1000);
    return () => clearTimeout(timer);
  }, [loaded, ledger, transactions, currency, locked, todayISO]);
}
