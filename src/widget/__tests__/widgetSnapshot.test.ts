import { buildWidgetSnapshot, parseWidgetSnapshot } from '../widgetSnapshot';
import { summariseLedger } from '../../utils/ledger';
import type { Transaction, TxType } from '../../types';

const tx = (id: string, date: string, type: TxType, amount: number, category = 'Food'): Transaction => ({
  id,
  date,
  title: id,
  amount,
  category,
  type,
  paymentMethod: 'UPI',
});

const txs = [
  tx('salary-nov', '2026-11-01', 'income', 50000, 'Salary'),
  tx('rent-nov', '2026-11-03', 'expense', 20000, 'Rent'),
  tx('salary-dec', '2026-12-01', 'income', 50000, 'Salary'),
  tx('lunch', '2026-12-25', 'expense', 350),
  tx('emi', '2026-12-25', 'emi', 1200, 'EMI'),
  tx('sip', '2026-12-25', 'investment', 1000, 'SIP'),
  // Future months are not counted yet.
  tx('next', '2027-01-02', 'expense', 999),
];

describe('buildWidgetSnapshot', () => {
  it('matches Home: earlier months carried in plus this month, and today’s spending', () => {
    const s = buildWidgetSnapshot(summariseLedger(txs), txs, { currency: '₹', month: '2026-12', day: '2026-12-25', locked: false });
    expect(s.left).toBe(30000 + 50000 - 350 - 1200 - 1000);
    expect(s.spentToday).toBe(1550);
    expect(s.hidden).toBe(false);
  });

  it('keeps no amounts when app lock is on', () => {
    const s = buildWidgetSnapshot(summariseLedger(txs), txs, { currency: '₹', month: '2026-12', day: '2026-12-25', locked: true });
    expect(s).toEqual({ currency: '₹', left: 0, spentToday: 0, day: '2026-12-25', hidden: true });
  });

  it('reads back what it saved, and rejects junk', () => {
    const s = buildWidgetSnapshot(summariseLedger(txs), txs, { currency: '₹', month: '2026-12', day: '2026-12-25', locked: false });
    expect(parseWidgetSnapshot(JSON.stringify(s))).toEqual(s);
    expect(parseWidgetSnapshot(null)).toBeNull();
    expect(parseWidgetSnapshot('not json')).toBeNull();
    expect(parseWidgetSnapshot('{"left":5}')).toBeNull();
  });
});
