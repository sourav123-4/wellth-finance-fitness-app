import type { CreditCard } from '../types';

// Bill periods for credit cards. Kept apart from cardDues so cardEntry can use them without an import cycle.

const pad = (n: number) => String(n).padStart(2, '0');
const daysIn = (y: number, m0: number) => new Date(Date.UTC(y, m0 + 1, 0)).getUTCDate();
/** YYYY-MM-DD for a day in month m0 (0-based, may overflow either way), clamped to the month's length. */
function dayOf(y: number, m0: number, day: number) {
  const d = new Date(Date.UTC(y, m0, 1));
  const yy = d.getUTCFullYear();
  const mm = d.getUTCMonth();
  return `${yy}-${pad(mm + 1)}-${pad(Math.min(Math.max(1, day), daysIn(yy, mm)))}`;
}
function nextDay(iso: string) {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}

/** Bill and due dates for a new card: IDFC bills on the 19th, other cards on the 15th; both due on the 5th. */
export function defaultBillDays(bank: string) {
  return { statementDay: /idfc/i.test(bank || '') ? 19 : 15, dueDay: 5 };
}

/**
 * First day of the oldest bill that is not due yet: the day after the last bill date whose due date
 * has passed. With bills on the 15th due on the 5th, on 12 Dec that is 16 Nov (the 15 Nov bill was
 * due on 5 Dec; spends from 16 Nov are on the 15 Dec bill, due 5 Jan).
 */
export function unpaidBillStart(card: Pick<CreditCard, 'statementDay' | 'dueDay'>, today: string): string {
  const statementDay = card.statementDay || 15;
  const dueDay = card.dueDay || 5;
  const y = Number(today.slice(0, 4));
  const m0 = Number(today.slice(5, 7)) - 1;
  for (let k = 0; k < 4; k += 1) {
    const bill = dayOf(y, m0 - k, statementDay);
    if (bill > today) continue;
    // Due later the same month when the due day comes after the bill day, otherwise the next month.
    const due = dayOf(y, m0 - k + (dueDay > statementDay ? 0 : 1), dueDay);
    if (due < today) return nextDay(bill);
  }
  return dayOf(y, m0 - 3, 1);
}
