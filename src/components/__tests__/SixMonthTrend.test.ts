import type { Transaction } from '../../types';
import { summariseLedger } from '../../utils/ledger';
import { sixMonthSpending } from '../SixMonthTrend';

const tx = (p: Partial<Transaction>): Transaction => ({
  id: Math.random().toString(36), date: '2026-11-05', title: 't', amount: 0, category: 'Food',
  type: 'expense', paymentMethod: 'UPI', ...p,
});

describe('sixMonthSpending', () => {
  const ledger = summariseLedger([
    tx({ date: '2026-12-02', amount: 500 }),
    tx({ date: '2026-12-03', type: 'emi', amount: 2000, category: 'EMI' }),
    tx({ date: '2026-12-04', type: 'income', amount: 40000, category: 'Salary' }),
    tx({ date: '2026-12-05', type: 'investment', amount: 3000, category: 'SIP' }),
    tx({ date: '2026-07-10', amount: 900 }),
    tx({ date: '2026-06-10', amount: 111 }),
  ]);

  it('gives six months ending at the chosen one, oldest first', () => {
    const months = sixMonthSpending(ledger, '2026-12');
    expect(months.map(m => m.key)).toEqual(['2026-07', '2026-08', '2026-09', '2026-10', '2026-11', '2026-12']);
    expect(months.map(m => m.label)).toEqual(['Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']);
  });

  it('counts expenses and EMIs as spent, not income or investments', () => {
    const months = sixMonthSpending(ledger, '2026-12');
    expect(months[5].spent).toBe(2500);
    expect(months[0].spent).toBe(900);
    expect(months[1].spent).toBe(0);
  });

  it('crosses into the previous year', () => {
    expect(sixMonthSpending(ledger, '2027-02').map(m => m.key)).toEqual(['2026-09', '2026-10', '2026-11', '2026-12', '2027-01', '2027-02']);
  });
});
