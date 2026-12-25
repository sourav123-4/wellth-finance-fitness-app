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

export type DayFlows = { spent: number; received: number; invested: number };

/**
 * What moved on each day, in rupees: spent (expenses and EMIs), received (income) and invested.
 * Transfers (a card bill paid from the bank) are left out: the money only moved.
 */
export function flowsByDay(txs: readonly Transaction[]): Map<string, DayFlows> {
  const paise = new Map<string, DayFlows>();
  for (const tx of txs) {
    const key = tx.type === 'expense' || tx.type === 'emi' ? 'spent' : tx.type === 'income' ? 'received' : tx.type === 'investment' ? 'invested' : null;
    if (!key) continue;
    const date = (tx.date || '').slice(0, 10);
    const day = paise.get(date) || { spent: 0, received: 0, invested: 0 };
    day[key] += toPaise(tx.amount);
    paise.set(date, day);
  }
  return new Map(
    [...paise].map(([date, d]) => [date, { spent: fromPaise(d.spent), received: fromPaise(d.received), invested: fromPaise(d.invested) }]),
  );
}

/** The same three totals for a whole list, e.g. the entries a search found. */
export function totalFlows(txs: readonly Transaction[]): DayFlows {
  const total = { spent: 0, received: 0, invested: 0 };
  for (const day of flowsByDay(txs).values()) {
    total.spent += toPaise(day.spent);
    total.received += toPaise(day.received);
    total.invested += toPaise(day.invested);
  }
  return { spent: fromPaise(total.spent), received: fromPaise(total.received), invested: fromPaise(total.invested) };
}

/** "₹750 spent · +₹1,000 in": what moved, spends first, at most `max` parts. */
export function flowsSummary(f: DayFlows | undefined, fmt: (n: number) => string, max = 2) {
  if (!f) return '';
  return [
    f.spent ? `${fmt(f.spent)} spent` : '',
    f.received ? `+${fmt(f.received)} in` : '',
    f.invested ? `${fmt(f.invested)} invested` : '',
  ].filter(Boolean).slice(0, max).join(' · ');
}
