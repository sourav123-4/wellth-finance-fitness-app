import type { LedgerSummary } from '../utils/ledger';
import { monthSummary, netOf } from '../utils/ledger';
import type { Transaction } from '../types';
import { fromPaise, toPaise } from '../utils/money';

/** The home screen widget's name in app.json (react-native-android-widget plugin). */
export const MONEY_WIDGET = 'Money';
/** Where the app leaves the numbers the widget shows; the widget runs without the app open. */
export const WIDGET_SNAPSHOT_KEY = 'wellth.widget.snapshot.v1';

export type WidgetSnapshot = {
  currency: string;
  /** "Available this month", the same figure as the top of Home. */
  left: number;
  /** Spent (expenses + EMIs) on `day`. */
  spentToday: number;
  /** YYYY-MM-DD the numbers were worked out on. */
  day: string;
  /** An app-lock PIN is set: the widget shows no amounts. */
  hidden: boolean;
};

const isEmi = (t: Transaction) => t.type === 'emi' || t.category?.trim().toLowerCase() === 'emi';

/**
 * The widget's numbers: money left (every month up to and including `month`, as Home works it out)
 * and what was spent on `day`. With an app lock on, no amounts are kept at all.
 */
export function buildWidgetSnapshot(
  ledger: LedgerSummary,
  transactions: Transaction[],
  opts: { currency: string; month: string; day: string; locked: boolean },
): WidgetSnapshot {
  if (opts.locked) return { currency: opts.currency, left: 0, spentToday: 0, day: opts.day, hidden: true };
  let paise = 0;
  ledger.months.forEach((m, key) => {
    if (key < opts.month) paise += toPaise(netOf(m.totals));
  });
  paise += toPaise(netOf(monthSummary(ledger, opts.month).totals));
  let spentToday = 0;
  for (const t of transactions) {
    if (t.date === opts.day && (t.type === 'expense' || isEmi(t))) spentToday += Number(t.amount) || 0;
  }
  return { currency: opts.currency, left: fromPaise(paise), spentToday: Math.round(spentToday * 100) / 100, day: opts.day, hidden: false };
}

/** Saved snapshot, or null when missing or unreadable. */
export function parseWidgetSnapshot(raw: string | null): WidgetSnapshot | null {
  if (!raw) return null;
  try {
    const s = JSON.parse(raw);
    if (!s || typeof s !== 'object' || typeof s.day !== 'string') return null;
    return {
      currency: typeof s.currency === 'string' ? s.currency : '₹',
      left: Number(s.left) || 0,
      spentToday: Number(s.spentToday) || 0,
      day: s.day,
      hidden: Boolean(s.hidden),
    };
  } catch {
    return null;
  }
}
