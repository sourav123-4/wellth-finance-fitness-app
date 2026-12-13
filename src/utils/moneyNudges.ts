import type { CreditCard, HisabState, RecurringRule, Transaction } from '../types';
import { cardDues } from './cardDues';
import { groupIN } from './fastFormat';
import { monthSummary, summariseLedger } from './ledger';

/** A shop or person's name as a key: "Swiggy", "SWIGGY " and "swiggy." are the same. */
export const nameKey = (title: string) => (title || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

/**
 * The category the person last gave a spend with this name ("Testmart" → Shopping after they
 * changed it once), so new entries from the same shop get it too. '' when there is none to learn.
 */
export function learnedCategory(title: string, transactions: readonly Transaction[]): string {
  const key = nameKey(title);
  if (key.length < 2) return '';
  let best: Transaction | undefined;
  for (const tx of transactions) {
    if (tx.type !== 'expense' || !tx.category || tx.category === 'Others' || nameKey(tx.title) !== key) continue;
    if (!best || (tx.date || '') > (best.date || '')) best = tx;
  }
  return best?.category || '';
}

const fmt = (n: number, currency: string) => `${currency}${groupIN(Math.round(n))}`;
const monthOf = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;

export type MoneyAlert = { id: string; title: string; body: string; tab: 'budgets' | 'planner' };

/**
 * Warnings to show now: a budget 80% used or gone over this month (each category, and the total),
 * and a credit card using over 30% of its limit. `sent` holds ids already shown, so each one is
 * shown once a month. Pure, so it can be tested without a phone.
 */
export function moneyAlerts(state: HisabState, now: Date, sent: ReadonlySet<string>): MoneyAlert[] {
  const currency = state.currency || '₹';
  const month = monthOf(now);
  const daysLeft = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate() - now.getDate();
  const left = daysLeft === 0 ? 'last day of the month' : `${daysLeft} ${daysLeft === 1 ? 'day' : 'days'} left`;
  const sums = monthSummary(summariseLedger(state.transactions || []), month);
  const out: MoneyAlert[] = [];

  const check = (name: string, spent: number, budget: number) => {
    if (!(budget > 0) || !(spent > 0)) return;
    const step = spent >= budget ? 100 : spent >= budget * 0.8 ? 80 : 0;
    if (!step) return;
    const id = `budget:${month}:${name}:${step}`;
    // Over the budget already: the 80% warning is not shown as well.
    if (sent.has(id) || (step === 80 && sent.has(`budget:${month}:${name}:100`))) return;
    const label = name === '*' ? 'Monthly budget' : `${name} budget`;
    out.push({
      id,
      title: step === 100 ? `${label} used up` : `${label} 80% used`,
      body: step === 100
        ? `${fmt(spent, currency)} spent of ${fmt(budget, currency)} (${fmt(spent - budget, currency)} over), ${left}.`
        : `${fmt(spent, currency)} of ${fmt(budget, currency)} used, ${left}.`,
      tab: 'budgets',
    });
  };

  const budgets = state.budgets || {};
  let total = 0;
  let withBudget = 0;
  for (const [category, raw] of Object.entries(budgets)) {
    const budget = Number(raw) || 0;
    total += budget;
    if (budget > 0) withBudget++;
    check(category, sums.expenseByCategory[category] || 0, budget);
  }
  // With one category budgeted, the total is that same budget: warned about once, above.
  if (withBudget > 1) check('*', sums.totals.expense, total);

  for (const card of state.creditCards || []) {
    const use = cardUse(card, state.transactions || []);
    if (use === null || use < 0.3) continue;
    const id = `cardUse:${month}:${card.id}`;
    if (sent.has(id)) continue;
    out.push({
      id,
      title: `${card.name}: ${Math.round(use * 100)}% of limit used`,
      body: `${fmt(cardDues(card, state.transactions || []), currency)} of ${fmt(card.limit, currency)}. Keeping it under 30% helps your credit score; paying part early brings it down.`,
      tab: 'planner',
    });
  }
  return out;
}

/** Share of the card's limit in use (0.45 = 45%), or null when no limit is set. */
export function cardUse(card: CreditCard, transactions: readonly Transaction[]): number | null {
  if (!(card.limit > 0)) return null;
  return Math.max(0, cardDues(card, transactions)) / card.limit;
}

export type SubscriptionGuess = {
  key: string;
  title: string;
  amount: number;
  category: string;
  paymentMethod: string;
  dayOfMonth: number;
  months: number;
};

/**
 * Payments that look like subscriptions or fixed monthly bills: the same name and amount (within
 * ₹1) in at least 2 of the last 3 months, the latest in the last 40 days, not yet a recurring
 * payment. EMIs, card bill payments, investments and transfers are left out.
 */
const CASUAL_CATEGORIES = new Set(['Food', 'Transport']);

export function findSubscriptions(
  transactions: readonly Transaction[],
  rules: readonly RecurringRule[],
  today: Date,
  dismissed: ReadonlySet<string> = new Set(),
): SubscriptionGuess[] {
  const since = new Date(today.getFullYear(), today.getMonth() - 3, today.getDate()).getTime();
  const recentFrom = today.getTime() - 40 * 86400000;
  const known = new Set(rules.map(r => nameKey(r.title)));
  const groups = new Map<string, Transaction[]>();
  for (const tx of transactions) {
    if (tx.type !== 'expense' || tx.link || tx.cardPaymentFor || !(tx.amount > 0)) continue;
    // Small food and travel buys repeat at the same price by chance (a ₹180 chowmein
    // twice is not a bill); a tiffin or milk account is larger and still shows.
    if (CASUAL_CATEGORIES.has(tx.category) && tx.amount < 500) continue;
    const at = new Date(`${tx.date}T12:00:00`).getTime();
    if (!(at >= since) || at > today.getTime() + 86400000) continue;
    const key = `${nameKey(tx.title)}|${Math.round(tx.amount)}`;
    if (nameKey(tx.title).length < 3) continue;
    const list = groups.get(key);
    if (list) list.push(tx);
    else groups.set(key, [tx]);
  }
  const out: SubscriptionGuess[] = [];
  for (const [key, list] of groups) {
    const name = key.split('|')[0];
    if (known.has(name) || dismissed.has(key)) continue;
    const months = new Set(list.map(tx => tx.date.slice(0, 7)));
    // Bought many times in a month (tea, auto rides) is a habit, not a subscription.
    if (months.size < 2 || list.length > months.size + 1) continue;
    const latest = list.reduce((a, b) => (a.date > b.date ? a : b));
    if (new Date(`${latest.date}T12:00:00`).getTime() < recentFrom) continue;
    out.push({
      key,
      title: latest.title,
      amount: latest.amount,
      category: latest.category,
      paymentMethod: latest.paymentMethod,
      dayOfMonth: Number(latest.date.slice(8, 10)) || 1,
      months: months.size,
    });
  }
  return out.sort((a, b) => b.amount - a.amount);
}
