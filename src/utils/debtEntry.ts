import type { DebtRecord, Loan, Transaction } from '../types';

/**
 * Reads udhar (money lent or borrowed) and its repayments from a typed or spoken entry, in English,
 * Hindi or Bengali (Roman script): "lent 2000 to Rahul", "gave 500 ramesh", "rahul ko 500 udhar
 * diya", "borrowed 1000 from Amit", "rahul returned 500", "repaid 1000 to amit".
 */
export type DebtAction = { action: 'lent' | 'borrowed' | 'got_back' | 'repaid'; person: string };

const ACTIONS: { action: DebtAction['action']; re: RegExp }[] = [
  { action: 'got_back', re: /\b(returned|got back|received back|gave back|paid back|wapas (?:mila|kiya|diya|de diya)|wapis (?:mila|kiya)|ferot (?:dilo|dilo|dise|pelam|pelum)|phirot (?:dilo|pelam))\b/i },
  { action: 'repaid', re: /\b(repaid|repay|returned to|paid back to|chukaya|chuka diya|lautaya|shodh (?:korlam|dilam)|ferot dilam)\b/i },
  { action: 'lent', re: /\b(lent|lend|gave|given|udhar diya|udhaar diya|udhar de|dhar dilam|dhaar dilam|dhar dilam|ধার দিলাম|उधार दिया)\b/i },
  { action: 'borrowed', re: /\b(borrowed|borrow|took from|taken from|udhar liya|udhaar liya|udhar li|dhar nilam|dhaar nilam|ধার নিলাম|उधार लिया)\b/i },
];

const NOT_NAMES = new Set([
  'to', 'from', 'ko', 'ke', 'ka', 'ki', 'se', 'er', 'theke', 'kache', 'rs', 'inr', 'rupees', 'taka', 'udhar', 'udhaar', 'dhar', 'dhaar', 'diya', 'liya',
  'dilam', 'nilam', 'lent', 'lend', 'gave', 'given', 'borrowed', 'borrow', 'took', 'taken', 'returned', 'repaid', 'repay', 'got', 'back', 'paid', 'received',
  'wapas', 'wapis', 'mila', 'kiya', 'de', 'li', 'ferot', 'phirot', 'pelam', 'dilo', 'cash', 'upi', 'via', 'for', 'as', 'loan', 'money', 'me', 'my', 'i', 'him',
  'her', 'today', 'yesterday', 'chukaya', 'lautaya', 'shodh', 'korlam', 'and', 'aur', 'ar', 'the', 'a', 'an', 'on', 'friend', 'bhai', 'dada', 'didi',
]);

const cap = (w: string) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase();

/** The person in an udhar sentence: after "to"/"from", before "ko"/"ke"/"er theke", else the first name-like word. */
function personIn(text: string): string {
  const t = text.replace(/[₹0-9.,]+/g, ' ').replace(/\s+/g, ' ').trim();
  const after = t.match(/\b(?:to|from)\s+([A-Za-z][A-Za-z]+(?:\s+[A-Z][a-z]+)?)/i);
  if (after && !NOT_NAMES.has(after[1].split(' ')[0].toLowerCase())) return after[1].split(' ').map(cap).join(' ');
  const before = t.match(/\b([A-Za-z][A-Za-z]+)\s+(?:ko|ke|ka|er theke|theke|kache|se)\b/i);
  if (before && !NOT_NAMES.has(before[1].toLowerCase())) return cap(before[1]);
  const word = t.split(' ').find(w => /^[A-Za-z]{2,}$/.test(w) && !NOT_NAMES.has(w.toLowerCase()));
  return word ? cap(word) : '';
}

export function detectDebtAction(text: string): DebtAction | null {
  if (!text) return null;
  // EMIs and bank loans are not udhar.
  if (/\bemi\b|\bloan emi\b|home loan|car loan|personal loan|credit card/i.test(text) && !/udhar|udhaar|dhar\b/i.test(text)) return null;
  const hit = ACTIONS.find(a => a.re.test(text));
  if (!hit) return null;
  const person = personIn(text);
  return person ? { action: hit.action, person } : null;
}

const sameName = (a: string, b: string) => {
  const x = a.trim().toLowerCase();
  const y = b.trim().toLowerCase();
  return !!x && !!y && (x === y || x.split(' ')[0] === y.split(' ')[0]);
};

/** The open udhar with this person that a repayment belongs to (lent → got back, borrowed → repaid). */
export function debtForRepayment(action: DebtAction, debts: readonly DebtRecord[]): DebtRecord | undefined {
  const type = action.action === 'got_back' ? 'lent' : 'borrowed';
  return debts.find(d => d.type === type && d.status !== 'settled' && sameName(d.personName, action.person));
}

/** Every open udhar of that kind with the person a repayment names, oldest first, so it pays off the oldest first. */
export function debtsForRepayment(action: DebtAction, debts: readonly DebtRecord[]): DebtRecord[] {
  const first = debtForRepayment(action, debts);
  if (!first) return [];
  const key = personKey(first.personName);
  return openOldestFirst(debts.filter(d => d.type === first.type && personKey(d.personName) === key));
}

/** One key per person: case and extra spaces do not matter ("rahul  " and "Rahul" are the same). */
export const personKey = (name: string) => (name || '').trim().replace(/\s+/g, ' ').toLowerCase();

/** Open records, oldest first: a repayment clears the oldest udhar before newer ones. */
export function openOldestFirst(debts: readonly DebtRecord[]): DebtRecord[] {
  // The list is newest first; reversed, records of the same day keep oldest-first order in the sort.
  return [...debts]
    .reverse()
    .filter(d => d.status !== 'settled' && d.amount - (d.settledAmount || 0) > 0)
    .sort((a, b) => (a.date || '').localeCompare(b.date || ''));
}

/**
 * The name to save a new udhar under, so one person stays one row: the spelling already used for
 * them (any case or spacing), or, for a first name alone, the one saved person with that first name.
 */
export function canonicalPerson(name: string, debts: readonly DebtRecord[]): string {
  const typed = (name || '').trim().replace(/\s+/g, ' ');
  const key = personKey(typed);
  if (!key) return typed;
  const exact = debts.find(d => personKey(d.personName) === key);
  if (exact) return exact.personName.trim().replace(/\s+/g, ' ');
  if (key.includes(' ')) return typed;
  const people = new Map<string, string>();
  for (const d of debts) {
    const k = personKey(d.personName);
    if (k.split(' ')[0] === key) people.set(k, d.personName.trim().replace(/\s+/g, ' '));
  }
  return people.size === 1 ? [...people.values()][0] : typed;
}

export type PersonDebts = {
  key: string;
  name: string;
  /** Newest first. */
  records: DebtRecord[];
  /** Still to get back from them (lent, not repaid yet). */
  toReceive: number;
  /** Still to pay them (borrowed, not repaid yet). */
  toPay: number;
  /** All money given or taken across the records, and how much of it is repaid. */
  total: number;
  settled: number;
  lastDate: string;
};

/** Groups udhar records into one entry per person, the person with the latest record first. */
export function groupDebtsByPerson(debts: readonly DebtRecord[]): PersonDebts[] {
  const map = new Map<string, PersonDebts>();
  for (const d of debts) {
    const key = personKey(d.personName);
    let g = map.get(key);
    if (!g) {
      g = { key, name: d.personName.trim().replace(/\s+/g, ' '), records: [], toReceive: 0, toPay: 0, total: 0, settled: 0, lastDate: '' };
      map.set(key, g);
    }
    g.records.push(d);
    const amount = Number(d.amount) || 0;
    const settled = Math.min(amount, Number(d.settledAmount) || 0);
    const left = d.status === 'settled' ? 0 : Math.max(0, amount - settled);
    if (d.type === 'lent') g.toReceive += left;
    else g.toPay += left;
    g.total += amount;
    g.settled += d.status === 'settled' ? amount : settled;
    if ((d.date || '') > g.lastDate) {
      g.lastDate = d.date || '';
      g.name = d.personName.trim().replace(/\s+/g, ' ');
    }
  }
  const groups = [...map.values()];
  for (const g of groups) g.records.sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  // People with money still open come first, then the most recent.
  return groups.sort((a, b) => {
    const openA = a.toReceive + a.toPay > 0 ? 1 : 0;
    const openB = b.toReceive + b.toPay > 0 ? 1 : 0;
    return openB - openA || b.lastDate.localeCompare(a.lastDate);
  });
}

const words = (s: string) => new Set((s || '').toLowerCase().split(/[^a-z0-9]+/).filter(w => w.length >= 3 && !['emi', 'loan', 'paid', 'the'].includes(w)));

/**
 * The loan an EMI entry pays: one whose name or lender shares a word with the entry, else the loan
 * whose EMI equals the amount, else the only active loan.
 */
export function loanForEmi(tx: Pick<Transaction, 'title' | 'notes' | 'amount'>, loans: readonly Loan[]): Loan | undefined {
  const active = loans.filter(l => l.status !== 'Paid Off' && l.remainingAmount > 0);
  const w = words(`${tx.title} ${tx.notes || ''}`);
  const byName = active.find(l => [...words(`${l.name} ${l.lender}`)].some(x => w.has(x)));
  if (byName) return byName;
  const byEmi = active.filter(l => Math.abs((l.monthlyEmi || 0) - tx.amount) < 1);
  if (byEmi.length === 1) return byEmi[0];
  return active.length === 1 ? active[0] : undefined;
}
