import type { Transaction } from '../types';
import { fromPaise, toPaise } from './money';

export type DayGroup = { date: string; txs: Transaction[] };

/**
 * Splits a newest-first list into one group per day, keeping the list's order. Entries of the same
 * day that are not next to each other (a list sorted another way) start a new group.
 */
export function groupByDay(txs: readonly Transaction[]): DayGroup[] {
  const groups: DayGroup[] = [];
  for (const tx of txs) {
    const date = (tx.date || '').slice(0, 10);
    const last = groups[groups.length - 1];
    if (last && last.date === date) last.txs.push(tx);
    else groups.push({ date, txs: [tx] });
  }
  return groups;
}

/** Money spent (expenses and EMIs) on each day, in rupees, for the day headings. */
export function spentByDay(txs: readonly Transaction[]): Map<string, number> {
  const paise = new Map<string, number>();
  for (const tx of txs) {
    if (tx.type !== 'expense' && tx.type !== 'emi') continue;
    const date = (tx.date || '').slice(0, 10);
    paise.set(date, (paise.get(date) || 0) + toPaise(tx.amount));
  }
  return new Map([...paise].map(([date, p]) => [date, fromPaise(p)]));
}
