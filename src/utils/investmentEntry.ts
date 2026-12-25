import type { Investment, Transaction } from '../types';

/** Investment kinds the app recognises in an entry, with the holding category and type they create. */
export type InvestmentKind = 'FD' | 'RD' | 'SIP' | 'PPF' | 'NPS' | 'Gold' | 'Stocks' | 'Mutual Fund' | 'Savings box' | 'LIC';

export const FD_CATEGORY = 'Fixed Deposit (FD)';
export const RD_CATEGORY = 'Recurring Deposit (RD)';
export const PPF_CATEGORY = 'PPF / NPS';
/** An LIC (or other life insurance) policy: premiums paid now and then, kept as a holding. */
export const LIC_CATEGORY = 'LIC policy';
export const isLic = (inv: Pick<Investment, 'category'>) => inv.category === LIC_CATEGORY;
/** Marked done: finished and the money taken out, so it is no longer held. */
export const isDone = (inv: Pick<Investment, 'status'>) => inv.status === 'completed';
/** What a holding is worth now: nothing once it is done (the money was taken out). */
export const heldValue = (inv: Pick<Investment, 'status' | 'currentValue'>) => (isDone(inv) ? 0 : Number(inv.currentValue) || 0);
/** Profit (or loss, below 0) on a done holding: what came out minus what went in. */
export const bookedProfit = (inv: Pick<Investment, 'currentValue' | 'totalInvested'>) =>
  Math.round(((Number(inv.currentValue) || 0) - (Number(inv.totalInvested) || 0)) * 100) / 100;
/** How often an LIC premium can be paid, in months. */
export const PREMIUM_EVERY = [1, 3, 6, 12] as const;
/** "a month", "every 3 months", "a year". */
export const premiumEveryLabel = (every?: number) =>
  !every || every === 1 ? 'a month' : every === 12 ? 'a year' : `every ${every} months`;

const monthIndex = (ym: string) => {
  const [y, m] = (ym || '').split('-').map(Number);
  return y && m ? y * 12 + (m - 1) : NaN;
};

/** The premium for the current cycle is paid: the last one was paid fewer than `premiumEvery` months ago. */
export function premiumPaidFor(inv: Pick<Investment, 'lastPaidMonth' | 'premiumEvery'>, thisMonth: string) {
  if (!inv.lastPaidMonth) return false;
  const gap = monthIndex(thisMonth) - monthIndex(inv.lastPaidMonth);
  return gap >= 0 && gap < Math.max(1, inv.premiumEvery || 1);
}

/** A premium falls due in this month (YYYY-MM): a whole number of cycles after the last one paid, or after the start. */
export function premiumDueIn(inv: Pick<Investment, 'lastPaidMonth' | 'premiumEvery' | 'startDate'>, month: string) {
  const anchor = inv.lastPaidMonth || (inv.startDate || '').slice(0, 7);
  const gap = monthIndex(month) - monthIndex(anchor);
  const every = Math.max(1, inv.premiumEvery || 1);
  return gap > 0 && gap % every === 0;
}

/** YYYY-MM-DD plus whole months, kept inside the month (31 Jan + 1 month = 28/29 Feb). */
function addMonthsKeepDay(date: string, months: number) {
  const [y, m, d] = date.split('-').map(Number);
  const first = new Date(y, m - 1 + months, 1);
  const last = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
  return `${first.getFullYear()}-${String(first.getMonth() + 1).padStart(2, '0')}-${String(Math.min(d, last)).padStart(2, '0')}`;
}

/**
 * The premiums of an LIC policy up to today: one every `premiumEvery` months from when the money
 * started being paid (`premiumsFrom`, else the start date). Each payment already in Daily Hisab
 * covers one due date, even when paid a little early or late; the rest are `missing`. `total` is
 * what has gone in: the payments in Daily Hisab at what was paid, plus the missing ones at the premium.
 */
export function licPremiumPlan(
  inv: Pick<Investment, 'startDate' | 'premiumsFrom' | 'premium' | 'premiumEvery'>,
  payments: readonly Pick<Transaction, 'amount' | 'date'>[],
  today: string,
) {
  const every = Math.max(1, inv.premiumEvery || 12);
  const from = /^\d{4}-\d{2}-\d{2}$/.test(inv.premiumsFrom || '') ? inv.premiumsFrom! : inv.startDate || '';
  const due: string[] = [];
  if (/^\d{4}-\d{2}-\d{2}$/.test(from)) {
    for (let k = 0; k < 1200; k++) {
      const date = addMonthsKeepDay(from, k * every);
      if (date > today) break;
      due.push(date);
    }
  }
  // A payment counts for a due date from half a cycle before it to half a cycle after.
  const early = Math.floor(every / 2);
  const late = every - early - 1;
  const unused = [...payments].sort((x, y) => (x.date || '').localeCompare(y.date || ''));
  const missing: string[] = [];
  for (const date of due) {
    const at = unused.findIndex(p => {
      const gap = monthIndex((p.date || '').slice(0, 7)) - monthIndex(date.slice(0, 7));
      return gap >= -early && gap <= late;
    });
    if (at >= 0) unused.splice(at, 1);
    else missing.push(date);
  }
  const paid = payments.reduce((sum, p) => sum + (Number(p.amount) || 0), 0);
  return {
    count: due.length,
    recorded: due.length - missing.length,
    missing,
    total: Math.round(paid + missing.length * (Number(inv.premium) || 0)),
  };
}

/** Premiums paid towards a holding from Daily Hisab (entries linked to it). */
export const paymentsFor = (invId: string, transactions: readonly Transaction[]) =>
  transactions.filter(t => t.type === 'investment' && t.link?.kind === 'investment' && t.link.id === invId);

/** Daily Hisab entries for a policy's premiums that aren't recorded yet, each on its due date. */
export function missingPremiumEntries(inv: Investment, transactions: readonly Transaction[], today: string, makeId: (k: number) => string): Transaction[] {
  const amount = Number(inv.premium) || 0;
  if (!(amount > 0)) return [];
  return licPremiumPlan(inv, paymentsFor(inv.id, transactions), today).missing.map((date, k) => ({
    id: makeId(k),
    date,
    title: `LIC premium - ${inv.name}`,
    amount,
    category: 'Investment',
    type: 'investment',
    paymentMethod: 'Auto-Debit',
    link: { kind: 'investment', id: inv.id },
    // Paid in an earlier month from money the app never saw: shown there, but not taken from the balance.
    ...(date.slice(0, 7) < today.slice(0, 7) ? { offBalance: true } : {}),
  }));
}

/**
 * Premiums added from a policy (ids "<time>-lic-<n>") before they were kept off the balance: the ones
 * for months before they were added. Returns the entries to update, or null when there are none.
 */
export function pastPremiumsOnBalance(transactions: readonly Transaction[]): Transaction[] | null {
  const out: Transaction[] = [];
  for (const tx of transactions) {
    if (tx.offBalance || tx.type !== 'investment' || tx.link?.kind !== 'investment') continue;
    const stamp = /^(\d{12,})-lic-\d+$/.exec(tx.id || '')?.[1];
    if (!stamp) continue;
    const added = new Date(Number(stamp));
    const addedMonth = `${added.getFullYear()}-${String(added.getMonth() + 1).padStart(2, '0')}`;
    if ((tx.date || '').slice(0, 7) < addedMonth) out.push({ ...tx, offBalance: true });
  }
  return out.length ? out : null;
}

const words = (s: string) => new Set((s || '').toLowerCase().split(/[^a-z0-9]+/).filter(w => w.length >= 2));

const LIC_WORDS = /\blic\b|jeevan/i;
/** "LIC housing loan EMI" is a loan, not a policy. */
const NOT_LIC = /\b(loan|emi|housing)\b/i;
/** The text names an LIC policy or its premium. */
export const mentionsLic = (text: string) => LIC_WORDS.test(text || '') && !NOT_LIC.test(text || '');
const LIC_GENERIC = ['lic', 'jeevan', 'premium', 'policy', 'insurance', 'life', 'paid', 'pay', 'for', 'the', 'of', 'payment', 'rs', 'inr'];

/**
 * The LIC policy a typed entry pays ("LIC premium 12000", "jeevan anand 5000"), when one is saved
 * in Investments: the one sharing a name word, else the one with that premium, else the first.
 * Without a saved policy the entry stays a bill.
 */
export function licPolicyFor(tx: Pick<Transaction, 'title' | 'notes' | 'amount'>, investments: readonly Investment[]): Investment | undefined {
  const text = `${tx.title || ''} ${tx.notes || ''}`;
  if (!mentionsLic(text)) return undefined;
  const policies = investments.filter(i => isLic(i) && (i.status || 'active') === 'active');
  if (!policies.length) return undefined;
  const w = [...words(text)].filter(x => !LIC_GENERIC.includes(x));
  return (
    policies.find(p => [...words(p.name)].some(x => !LIC_GENERIC.includes(x) && w.includes(x))) ||
    policies.find(p => Math.abs((p.premium || 0) - tx.amount) < 1) ||
    policies[0]
  );
}

/** Money kept aside at home (a box, gullak, piggy bank): set apart from the balance, no interest. */
export const SAVINGS_BOX_CATEGORY = 'Savings box';
export const isSavingsBox = (inv: Pick<Investment, 'category'>) => inv.category === SAVINGS_BOX_CATEGORY;
/** A SIP or RD still being paid into: not marked done and not matured. */
export const isRunningSip = (inv: Pick<Investment, 'status'>) => inv.status !== 'completed' && inv.status !== 'matured';
/** The platform shown for a holding: its own, else Home for a savings box and Direct for the rest. */
export const platformLabel = (inv: Pick<Investment, 'platform' | 'category'>) =>
  (inv.platform || '').trim() || (isSavingsBox(inv) ? 'Home' : 'Direct');

const BOX_WORDS = /savings?\s*box|money\s*box|cash\s*box|piggy\s*bank|gullak|golak|bachat\s*box|tiffin\s*box\s*savings/i;
const TAKE_OUT = /\b(nikala|nikali|nikal\s*liya|withdraw|withdrew|withdrawn|took\s*out|taken\s*out|take\s*out|took|taken|from|se|theke|tullam|tule\s*nilam|ber\s*korlam|bar\s*korlam)\b/i;

/** "took 500 from savings box", "gullak se 500 nikala", "box theke 300 tullam": money taken out of a box. */
export const isBoxWithdrawal = (text: string) => BOX_WORDS.test(text || '') && TAKE_OUT.test(text || '');

const KINDS: { kind: InvestmentKind; re: RegExp; category: string; type: string; monthly: boolean; not?: RegExp }[] = [
  { kind: 'Savings box', re: BOX_WORDS, category: SAVINGS_BOX_CATEGORY, type: 'Savings', monthly: false },
  { kind: 'LIC', re: /\blic\b|jeevan\s+[a-z]+/i, category: LIC_CATEGORY, type: 'Premium', monthly: false, not: NOT_LIC },
  { kind: 'FD', re: /\bfd\b|\bfds\b|fixed\s*deposit|term\s*deposit/i, category: FD_CATEGORY, type: 'Lump Sum', monthly: false },
  { kind: 'RD', re: /\brd\b|\brds\b|recurring\s*deposit/i, category: RD_CATEGORY, type: 'RD', monthly: true },
  { kind: 'PPF', re: /\bppf\b|public\s*provident/i, category: PPF_CATEGORY, type: 'Lump Sum', monthly: false },
  { kind: 'NPS', re: /\bnps\b|national\s*pension/i, category: PPF_CATEGORY, type: 'Lump Sum', monthly: false },
  { kind: 'SIP', re: /\bsip\b|\bsips\b/i, category: 'Mutual Fund', type: 'SIP', monthly: true },
  { kind: 'Gold', re: /\bgold\b|\bsgb\b|sovereign\s*gold/i, category: 'Gold / Crypto', type: 'Lump Sum', monthly: false },
  { kind: 'Stocks', re: /\bstocks?\b|\bshares?\b|zerodha|upstox|\bequity\b/i, category: 'Equity / Stocks', type: 'Lump Sum', monthly: false },
  { kind: 'Mutual Fund', re: /mutual\s*funds?|\bmf\b|groww/i, category: 'Mutual Fund', type: 'Lump Sum', monthly: false },
];

/** The investment kind named in a piece of text ("50000 FD SBI" → FD), or null. */
export function detectInvestmentKind(text: string) {
  return KINDS.find(k => k.re.test(text || '') && !(k.not && k.not.test(text || ''))) ?? null;
}

const LABEL: Record<InvestmentKind, string> = {
  FD: 'FD', RD: 'RD', SIP: 'SIP', PPF: 'PPF', NPS: 'NPS', Gold: 'Gold', Stocks: 'Stocks', 'Mutual Fund': 'Mutual Fund', 'Savings box': 'Savings box', LIC: 'LIC',
};

const LIC_FILLER = /\b(lic|premium|policy|paid|pay|payment|installment|instalment|kisti|yearly|monthly|quarterly|half|year|month|for|of|the|rs|inr|to|via|upi|cash)\b/gi;

/** An LIC policy's name from an entry: "jeevan anand premium 5000" → "Jeevan Anand", else "LIC policy". */
export function licPolicyName(text: string) {
  const nice = (text || '')
    .replace(/[₹0-9.,]+/g, ' ')
    .replace(LIC_FILLER, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .split(' ')
    .filter(Boolean)
    .slice(0, 3)
    .map(w => w[0].toUpperCase() + w.slice(1).toLowerCase())
    .join(' ');
  return nice || 'LIC policy';
}

/** How often a premium is paid, from words in the entry; a year when it does not say. */
export function premiumEveryIn(text: string) {
  const t = text || '';
  if (/\b(monthly|every\s*month|per\s*month|a\s*month|mahina|masik)\b/i.test(t)) return 1;
  if (/\b(quarterly|quarter|3\s*months?)\b/i.test(t)) return 3;
  if (/\b(half[\s-]*yearly|half[\s-]*year|6\s*months?)\b/i.test(t)) return 6;
  return 12;
}

const FILLER = /\b(in|into|for|at|on|to|the|a|my|new|started|start|open|opened|opening|invest|invested|investment|deposit|deposited|paid|pay|of|rs|inr|rupees|month|monthly|via|upi|bank|account|ac|a\/c)\b/gi;

/** A short holding name from the entry text: "50000 fd in sbi" → "SBI FD". */
export function holdingName(text: string, kind: InvestmentKind) {
  if (kind === 'LIC') return licPolicyName(text);
  const k = KINDS.find(x => x.kind === kind)!;
  const rest = (text || '')
    .replace(k.re, ' ')
    .replace(/[₹0-9.,]+/g, ' ')
    .replace(FILLER, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const nice = rest
    .split(' ')
    .filter(Boolean)
    .slice(0, 4)
    // Bank names (sbi, hdfc) in capitals; a box's own name ("home") in normal case.
    .map(w => (w.length <= 4 && kind !== 'Savings box' ? w.toUpperCase() : w[0].toUpperCase() + w.slice(1)))
    .join(' ');
  if (!nice) return kind === 'FD' ? 'Fixed Deposit' : kind === 'RD' ? 'Recurring Deposit' : LABEL[kind];
  if (kind === 'Savings box') return nice.toLowerCase().includes('box') ? nice : `${nice} box`;
  return `${nice} ${LABEL[kind]}`;
}

/**
 * What an investment entry does to the portfolio: add the amount to an existing holding of the
 * same kind (same name words, or the only active RD / SIP of that kind), or create a new holding.
 * Returns null when the entry is not an investment of a known kind.
 */
export function holdingChangeForEntry(
  tx: Pick<Transaction, 'title' | 'amount' | 'notes' | 'type' | 'date'>,
  investments: readonly Investment[],
): { addToId: string; amount: number } | { create: Omit<Investment, 'id'> } | null {
  if (!(tx.amount > 0)) return null;
  const policy = licPolicyFor(tx, investments);
  if (policy) return { addToId: policy.id, amount: tx.amount };
  const k = detectInvestmentKind(tx.title) ?? detectInvestmentKind(tx.notes || '');
  if (!k) return null;
  const name = holdingName(tx.title || tx.notes || '', k.kind);
  const nameWords = words(name);
  const sameKind = investments.filter(i => i.category === k.category && (i.status || 'active') === 'active');
  const byName = sameKind.find(i => {
    const iw = words(i.name);
    const shared = [...nameWords].filter(w => iw.has(w) && !['fd', 'rd', 'sip', 'ppf', 'nps', 'fixed', 'recurring', 'deposit', 'box', 'savings', 'saving'].includes(w));
    return shared.length > 0;
  });
  // Monthly kinds (RD, SIP) without a distinguishing name go to the single holding of that kind.
  const genericWords = ['rd', 'sip', 'recurring', 'deposit', 'savings', 'saving', 'box', 'money', 'cash', 'piggy', 'bank', 'gullak', 'golak'];
  const generic = !byName && (k.monthly || k.kind === 'Savings box') && sameKind.length === 1 && [...nameWords].every(w => genericWords.includes(w));
  const target = byName ?? (generic ? sameKind[0] : undefined);
  // A new lump sum (FD, PPF...) is a new holding even with the same bank name.
  if (target && (k.monthly || k.kind === 'PPF' || k.kind === 'NPS' || k.kind === 'Savings box')) return { addToId: target.id, amount: tx.amount };
  return {
    create: {
      name,
      category: k.category,
      type: k.type,
      monthlySip: k.monthly ? tx.amount : 0,
      totalInvested: tx.amount,
      currentValue: tx.amount,
      platform: '',
      startDate: tx.date,
      status: 'active',
      lastPaidMonth: k.monthly || k.kind === 'LIC' ? (tx.date || '').slice(0, 7) : undefined,
      ...(k.kind === 'LIC'
        ? { platform: 'LIC', premium: tx.amount, premiumEvery: premiumEveryIn(`${tx.title} ${tx.notes || ''}`) }
        : {}),
    },
  };
}

/** LIC payments saved in Daily Hisab as bills (before LIC counted as an investment), not linked to anything. */
export function looseLicEntries(transactions: readonly Transaction[]): Transaction[] {
  return transactions.filter(
    t => (t.type === 'expense' || t.type === 'investment') && !t.link && t.amount > 0 && mentionsLic(`${t.title || ''} ${t.notes || ''}`),
  );
}

const monthNo = (date: string) => {
  const [y, m] = (date || '').split('-').map(Number);
  return y && m ? y * 12 + m : NaN;
};

/** How often the payments came (1, 3, 6 or 12 months), from the usual gap between them; a year for one payment. */
export function guessPremiumEvery(dates: readonly string[]) {
  const months = [...new Set(dates.map(monthNo).filter(n => !Number.isNaN(n)))].sort((a, b) => a - b);
  if (months.length < 2) return 12;
  const gaps = months.slice(1).map((m, i) => m - months[i]).sort((a, b) => a - b);
  const gap = gaps[Math.floor(gaps.length / 2)];
  return [1, 3, 6, 12].reduce((best, n) => (Math.abs(n - gap) < Math.abs(best - gap) ? n : best), 12);
}

/**
 * Moves LIC payments from Daily Hisab's bills into Investments: each becomes an investment entry
 * linked to its policy (a saved one that matches, else one new policy made from them all), and the
 * policy's paid amount goes up by what they add up to. The balance stays the same: both are money out.
 */
export function adoptLicEntries(
  data: { transactions: readonly Transaction[]; investments: readonly Investment[] },
  newId: string,
): { transactions: Transaction[]; investments: Investment[]; moved: number; total: number; names: string[] } | null {
  const loose = looseLicEntries(data.transactions);
  if (!loose.length) return null;
  let investments = [...data.investments];
  const target = new Map<string, string>();
  const unmatched: Transaction[] = [];
  for (const tx of loose) {
    const policy = licPolicyFor(tx, investments);
    if (policy) target.set(tx.id, policy.id);
    else unmatched.push(tx);
  }
  if (unmatched.length) {
    const byDate = [...unmatched].sort((a, b) => (a.date || '').localeCompare(b.date || ''));
    const latest = byDate[byDate.length - 1];
    investments = [
      {
        id: newId,
        name: licPolicyName(byDate.map(t => t.title).find(t => licPolicyName(t) !== 'LIC policy') || ''),
        category: LIC_CATEGORY,
        type: 'Premium',
        monthlySip: 0,
        totalInvested: 0,
        currentValue: 0,
        platform: 'LIC',
        startDate: byDate[0].date,
        status: 'active',
        premium: latest.amount,
        premiumEvery: guessPremiumEvery(byDate.map(t => t.date)),
      },
      ...investments,
    ];
    for (const tx of unmatched) target.set(tx.id, newId);
  }
  const added = new Map<string, { amount: number; month: string }>();
  for (const tx of loose) {
    const id = target.get(tx.id)!;
    const a = added.get(id) || { amount: 0, month: '' };
    a.amount += tx.amount;
    const month = (tx.date || '').slice(0, 7);
    if (month > a.month) a.month = month;
    added.set(id, a);
  }
  investments = investments.map(i => {
    const a = added.get(i.id);
    if (!a) return i;
    return {
      ...i,
      totalInvested: Math.round(((i.totalInvested || 0) + a.amount) * 100) / 100,
      currentValue: Math.round(((i.currentValue || 0) + a.amount) * 100) / 100,
      lastPaidMonth: !i.lastPaidMonth || a.month > i.lastPaidMonth ? a.month : i.lastPaidMonth,
    };
  });
  const transactions = data.transactions.map(t =>
    target.has(t.id) ? { ...t, type: 'investment' as const, category: 'Investment', link: { kind: 'investment' as const, id: target.get(t.id)! } } : t,
  );
  const total = Math.round(loose.reduce((s, t) => s + t.amount, 0) * 100) / 100;
  const names = [...new Set([...target.values()])].map(id => investments.find(i => i.id === id)?.name || 'LIC policy');
  return { transactions, investments, moved: loose.length, total, names };
}
