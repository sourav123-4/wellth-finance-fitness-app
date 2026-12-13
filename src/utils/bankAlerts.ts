import type { CreditCard, Transaction } from '../types';
import { cardBankIn } from './cardEntry';
import { localDateISO } from './date';

/** A payment alert read from a bank, card or UPI app notification (or a bank SMS shown as one). */
export type BankAlert = { id: string; app: string; title: string; text: string; postedAt: number };

/** What an alert says happened, ready to become an entry after the person checks it. */
export type AlertPayment = {
  alertId: string;
  date: string;
  amount: number;
  /** Money out or money in. Card bill payments from the bank are 'card_bill'. */
  kind: 'expense' | 'income' | 'card_bill';
  /** Who was paid, or who paid ("Swiggy", "Rahul"). */
  party: string;
  method: 'Credit Card' | 'Debit Card' | 'UPI' | 'NetBanking' | 'Bank';
  /** Card issuer for a card spend or bill ("IDFC"), so the entry links to the right card. */
  cardBank: string;
  /** The alert, shortened, for the person to check. */
  source: string;
};

const AMOUNT = /(?:₹|rs\.?|inr)\s*([0-9][0-9,]*(?:\.[0-9]{1,2})?)/i;
/** Not a payment that happened: codes, bills to pay, offers, failures, requests, future debits. */
const IGNORE = new RegExp(
  [
    '\\botp\\b', 'one time password', 'verification code', '\\bis due\\b', 'due date', 'due on', 'min(?:imum)? (?:amount )?due',
    'statement (?:is )?generated', 'total (?:amount )?due', 'requested (?:money|rs|inr|₹)', 'has requested', 'collect request',
    'request (?:of|for) (?:rs|inr|₹)', '\\bfailed\\b', '\\bdeclined\\b', 'unsuccessful', 'could not be', 'will be debited',
    'scheduled', 'upcoming', 'reminder', '\\boffer\\b', 'cashback (?:up ?to|of up)', '\\bwin\\b', 'pre-?approved', '\\bloan offer',
    'eligible', 'emi conversion', 'reversed', 'reversal', 'atm withdrawal', 'withdrawn at atm', 'cash withdrawal',
  ].join('|'),
  'i',
);
const DEBIT = /\b(debited|spent|paid|sent|purchase|txn of|transaction of|used (?:for|at)|charged|deducted|payment of)\b/i;
const CREDIT = /\b(credited|received|deposited|refund(?:ed)?|added to your)\b/i;
const CREDIT_CARD = /\bcredit\s*card\b|\bcc\b(?!\s*ref)/i;
const DEBIT_CARD = /\bdebit\s*card\b/i;

const clean = (s: string) => s.replace(/\s+/g, ' ').trim();
const titleCase = (s: string) => s.toLowerCase().replace(/(^|[\s.&-])([a-z])/g, (_m, a, b) => a + b.toUpperCase());

/** Who the money went to or came from, from the words after "at", "to", "by" or "from". */
function partyIn(text: string, kind: AlertPayment['kind']): string {
  const vpa = /\b(?:to|by|from)\s+(?:vpa\s+)?([a-z0-9._-]+)@[a-z]+/i.exec(text);
  if (vpa) return titleCase(vpa[1].replace(/[._-]+/g, ' ').replace(/\d+/g, '').trim() || vpa[1]);
  // "at Amazon" beats "on your card": try the words in order of how surely they name the shop or person.
  const order = kind === 'income' ? ['from', 'by'] : ['at', 'to', 'towards'];
  let party = '';
  for (const word of order) {
    const re = new RegExp(`\\b${word}\\s+([A-Za-z][A-Za-z0-9&'.\\- ]{1,40}?)(?=\\s+(?:on|via|using|ref|upi|for|txn|at|from|avl|bal|info|dated)\\b|[.,;:()]|$)`, 'i');
    const m = re.exec(text);
    if (!m) continue;
    party = clean(m[1]).replace(/\b(?:your|a\/?c|account|card|bank|xx\w*|ending\s*\w*)\b.*$/i, '').trim();
    if (party.length >= 2 && !/^\d/.test(party)) break;
    party = '';
  }
  return party ? titleCase(party) : '';
}

/**
 * Reads one alert. Returns null for anything that is not a completed payment (OTPs, bills due,
 * offers, failed payments, collect requests, ATM cash) or has no amount.
 */
export function readBankAlert(alert: BankAlert): AlertPayment | null {
  const text = clean(`${alert.title}. ${alert.text}`);
  if (IGNORE.test(text)) return null;
  const amountMatch = AMOUNT.exec(text);
  if (!amountMatch) return null;
  // The first amount that is not a balance or limit ("Avl bal Rs 5,000").
  const before = text.slice(Math.max(0, amountMatch.index - 22), amountMatch.index).toLowerCase();
  if (/(?:bal(?:ance)?|limit|avl)[\s.:]*$/.test(before)) return null;
  const amount = Number(amountMatch[1].replace(/,/g, ''));
  if (!(amount > 0) || amount > 10_000_000) return null;

  const debit = DEBIT.test(text);
  const credit = CREDIT.test(text);
  if (!debit && !credit) return null;
  const onCreditCard = CREDIT_CARD.test(text) && !DEBIT_CARD.test(text);
  let kind: AlertPayment['kind'] = debit && (!credit || text.search(DEBIT) < text.search(CREDIT)) ? 'expense' : 'income';
  // Money in on a credit card is the card's side of a bill payment (or a refund): the bank's debit
  // alert for that payment is the one to record, so this one is skipped.
  if (onCreditCard && (kind === 'income' || /\b(?:received|credited)\b/i.test(text))) return null;
  // Money out of the bank towards a credit card is the card bill.
  if (kind === 'expense' && onCreditCard && /\b(?:towards|bill|payment)\b/i.test(text) && !/\bspent|purchase|at\b/i.test(text)) kind = 'card_bill';

  const method: AlertPayment['method'] = onCreditCard
    ? 'Credit Card'
    : DEBIT_CARD.test(text)
      ? 'Debit Card'
      : /\bupi\b|\bvpa\b|@[a-z]+\b/i.test(text)
        ? 'UPI'
        : /\b(?:neft|imps|rtgs|net\s*banking)\b/i.test(text)
          ? 'NetBanking'
          : 'Bank';
  return {
    alertId: alert.id,
    date: localDateISO(new Date(alert.postedAt)),
    amount: Math.round(amount * 100) / 100,
    kind,
    party: kind === 'card_bill' ? '' : partyIn(text, kind),
    method,
    cardBank: onCreditCard ? cardBankIn(text) : '',
    source: text.slice(0, 160),
  };
}

/** Drops alerts already turned into entries, and the same payment alerted twice (bank SMS and the app). */
export function newPayments(found: AlertPayment[], seen: ReadonlySet<string>): AlertPayment[] {
  const out: AlertPayment[] = [];
  for (const p of found) {
    if (seen.has(p.alertId)) continue;
    const twin = out.find(o => o.amount === p.amount && o.kind === p.kind && o.date === p.date && (o.party === p.party || !o.party || !p.party));
    if (twin) continue;
    out.push(p);
  }
  return out;
}

/**
 * The entry an alert becomes. A card spend is linked to the saved card of that bank; with no saved
 * card the bank is named in the title, so the usual card linking adds the card. A card bill reads
 * "IDFC credit card bill", which the card linking turns into a payment to that card.
 */
export function transactionFor(
  p: AlertPayment,
  cards: readonly CreditCard[],
  newId: () => string,
  categoryFor: (text: string) => string,
): Transaction {
  const base = { id: newId(), date: p.date, amount: p.amount, notes: `From bank alert: ${p.source}` };
  if (p.kind === 'card_bill') {
    return { ...base, title: `${p.cardBank ? `${p.cardBank} ` : ''}credit card bill`, category: 'Card Payment', type: 'expense', paymentMethod: 'NetBanking' };
  }
  if (p.kind === 'income') {
    return { ...base, title: p.party ? `From ${p.party}` : 'Money received', category: 'Income', type: 'income', paymentMethod: p.method === 'UPI' ? 'UPI' : 'NetBanking' };
  }
  const name = p.party || 'Payment';
  const category = p.party ? categoryFor(p.party) : 'Others';
  if (p.method !== 'Credit Card') {
    return { ...base, title: name, category, type: 'expense', paymentMethod: p.method === 'Bank' ? 'NetBanking' : p.method };
  }
  const saved = p.cardBank
    ? cards.filter(c => cardBankIn(`${c.bank} ${c.name}`) === p.cardBank)
    : cards.length === 1 ? [...cards] : [];
  if (saved.length === 1) return { ...base, title: name, category, type: 'expense', paymentMethod: 'Credit Card', linkedCreditCardId: saved[0].id };
  return { ...base, title: p.cardBank ? `${name} (${p.cardBank} credit card)` : name, category, type: 'expense', paymentMethod: 'Credit Card' };
}
