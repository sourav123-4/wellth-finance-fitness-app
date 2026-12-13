import AsyncStorage from '@react-native-async-storage/async-storage';
import { bankAlertsAvailable, takeBankAlerts } from '../../modules/bank-alerts/src';
import { AlertPayment, newPayments, readBankAlert } from '../utils/bankAlerts';

/**
 * Payments read from bank alerts, waiting for the person to add or skip them. Kept on this phone
 * only (alerts are personal and each phone catches its own).
 */
const PENDING = '@wellth_alerts_pending';
const SEEN = '@wellth_alerts_seen';
const MAX_SEEN = 500;
/** Alerts older than this are not offered: the person has likely entered them by hand already. */
const MAX_AGE_MS = 14 * 86400000;

async function readList<T>(key: string): Promise<T[]> {
  try {
    const list = JSON.parse((await AsyncStorage.getItem(key)) || '[]');
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

/** Takes new alerts from the phone, reads the payments in them and returns everything waiting. */
export async function collectBankAlertPayments(now = Date.now()): Promise<AlertPayment[]> {
  const pending = await readList<AlertPayment>(PENDING);
  if (!bankAlertsAvailable) return pending;
  const raw = takeBankAlerts().filter(a => now - a.postedAt < MAX_AGE_MS);
  if (!raw.length) return pending;
  const seen = new Set(await readList<string>(SEEN));
  const found = raw
    .sort((a, b) => a.postedAt - b.postedAt)
    .map(readBankAlert)
    .filter((p): p is AlertPayment => !!p);
  // Compared with the waiting ones too, so the same payment alerted again is not offered twice.
  const fresh = newPayments([...pending, ...found], seen).filter(p => !pending.some(w => w.alertId === p.alertId));
  if (!fresh.length) return pending;
  const next = [...pending, ...fresh];
  await AsyncStorage.setItem(PENDING, JSON.stringify(next));
  return next;
}

/** Removes payments from the waiting list once added or skipped, and remembers them. */
export async function finishBankAlertPayments(alertIds: string[]): Promise<AlertPayment[]> {
  const done = new Set(alertIds);
  const pending = (await readList<AlertPayment>(PENDING)).filter(p => !done.has(p.alertId));
  const seen = [...(await readList<string>(SEEN)), ...alertIds].slice(-MAX_SEEN);
  await AsyncStorage.multiSet([[PENDING, JSON.stringify(pending)], [SEEN, JSON.stringify(seen)]]);
  return pending;
}
