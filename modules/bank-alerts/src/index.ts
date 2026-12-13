import { requireOptionalNativeModule } from 'expo';

type Native = { isEnabled(): boolean; openSettings(): void; takeAlerts(): string };

const native = requireOptionalNativeModule<Native>('BankAlerts');

export type RawBankAlert = { id: string; app: string; title: string; text: string; postedAt: number };

/** False on iOS and in Expo Go, where there is no notification listener. */
export const bankAlertsAvailable = native != null;

export const bankAlertsEnabled = (): boolean => {
  try { return native?.isEnabled() ?? false; } catch { return false; }
};

export const openBankAlertSettings = () => native?.openSettings();

/** The alerts caught since the last call; each is handed out once. */
export function takeBankAlerts(): RawBankAlert[] {
  if (!native) return [];
  try {
    const list = JSON.parse(native.takeAlerts());
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}
