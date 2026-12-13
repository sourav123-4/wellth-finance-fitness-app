import { cardUse, findSubscriptions, learnedCategory, moneyAlerts } from '../moneyNudges';
import type { CreditCard, HisabState, Transaction } from '../../types';

let n = 0;
const tx = (date: string, title: string, amount: number, extra: Partial<Transaction> = {}): Transaction => ({
  id: `t${++n}`, date, title, amount, category: 'Others', type: 'expense', paymentMethod: 'UPI', ...extra,
});
const state = (over: Partial<HisabState>): HisabState => ({
  schemaVersion: 2, currency: '₹', theme: 'midnight', groqKey: '', transactions: [], loans: [], investments: [], salary: [],
  debts: [], recurringRules: [], creditCards: [], savingsGoals: [], budgets: {}, ...over,
});

describe('learning categories from shop names', () => {
  it('uses the category last given to the same name', () => {
    const txs = [tx('2026-11-02', 'Testmart', 100, { category: 'Food' }), tx('2026-12-01', 'TESTMART.', 200, { category: 'Shopping' }), tx('2026-12-05', 'Testmart', 50)];
    expect(learnedCategory('testmart', txs)).toBe('Shopping');
  });
  it('learns nothing from Others or other names', () => {
    expect(learnedCategory('Zepto', [tx('2026-12-01', 'Zepto', 10), tx('2026-12-01', 'Swiggy', 10, { category: 'Food' })])).toBe('');
  });
});

describe('budget and card warnings', () => {
  const now = new Date(2026, 11, 19, 10);
  const food = (amount: number) => tx('2026-12-10', 'Groceries', amount, { category: 'Food' });

  it('warns at 80% with the days left, once', () => {
    const s = state({ budgets: { Food: 3000, Bills: 0 }, transactions: [food(2400)] });
    const alerts = moneyAlerts(s, now, new Set());
    expect(alerts).toHaveLength(1);
    expect(alerts[0]).toMatchObject({ id: 'budget:2026-12:Food:80', title: 'Food budget 80% used', body: '₹2,400 of ₹3,000 used, 12 days left.' });
    expect(moneyAlerts(s, now, new Set([alerts[0].id]))).toHaveLength(0);
  });

  it('says when a budget is gone over, and not the 80% warning as well', () => {
    const s = state({ budgets: { Food: 3000, Bills: 1000 }, transactions: [food(3500)] });
    const alerts = moneyAlerts(s, now, new Set());
    const ids = alerts.map(a => a.id);
    expect(ids).toEqual(['budget:2026-12:Food:100', 'budget:2026-12:*:80']);
    expect(alerts[0]).toMatchObject({ title: 'Food budget used up', body: '₹3,500 spent of ₹3,000 (₹500 over), 12 days left.' });
    expect(alerts[1].title).toBe('Monthly budget 80% used');
    expect(moneyAlerts(s, now, new Set(ids))).toHaveLength(0);
  });

  it('warns when a card uses over 30% of its limit', () => {
    const card: CreditCard = { id: 'c1', name: 'IDFC Card', bank: 'IDFC', limit: 10000, statementDay: 20, dueDay: 5, currentOutstanding: 4500, duesSince: '2026-12-15' };
    expect(cardUse(card, [])).toBeCloseTo(0.45);
    const alerts = moneyAlerts(state({ creditCards: [card] }), now, new Set());
    expect(alerts[0]).toMatchObject({ id: 'cardUse:2026-12:c1', title: 'IDFC Card: 45% of limit used' });
    expect(cardUse({ ...card, limit: 0 }, [])).toBeNull();
  });
});

describe('spotting subscriptions', () => {
  const today = new Date(2026, 11, 13);
  it('finds the same payment in two or more months', () => {
    const txs = [tx('2026-10-05', 'Netflix', 199, { category: 'Entertainment' }), tx('2026-11-05', 'Netflix', 199), tx('2026-12-05', 'netflix', 199), tx('2026-12-07', 'Jio recharge', 299), tx('2026-11-08', 'Jio Recharge', 299)];
    const found = findSubscriptions(txs, [], today);
    expect(found.map(f => [f.title, f.amount, f.dayOfMonth, f.months])).toEqual([['Jio recharge', 299, 7, 2], ['netflix', 199, 5, 3]]);
  });
  it('skips habits, saved recurring payments, dismissed ones, linked entries and old ones', () => {
    const tea = ['2026-11-01', '2026-11-02', '2026-11-03', '2026-12-01', '2026-12-02'].map(d => tx(d, 'Tea', 20));
    const emi = [tx('2026-11-05', 'Bike EMI', 3000, { link: { kind: 'loanEmi', id: 'l1' } }), tx('2026-12-05', 'Bike EMI', 3000, { link: { kind: 'loanEmi', id: 'l1' } })];
    const gym = [tx('2026-11-01', 'Gym', 800), tx('2026-12-01', 'Gym', 800)];
    const old = [tx('2026-09-10', 'Old app', 99), tx('2026-10-10', 'Old app', 99)];
    const rules = [{ id: 'r', title: 'Gym', amount: 800, category: 'Health', type: 'expense' as const, paymentMethod: 'UPI', frequency: 'monthly' as const, dayOfMonth: 1, active: true }];
    expect(findSubscriptions([...tea, ...emi, ...gym, ...old], rules, today)).toEqual([]);
    expect(findSubscriptions(gym, [], today, new Set(['gym|800']))).toEqual([]);
  });
  it('ignores small food and travel buys that repeat by chance, but keeps a tiffin account', () => {
    const snack = [tx('2026-11-06', 'choumin', 180, { category: 'Food' }), tx('2026-12-06', 'choumin', 180, { category: 'Food' })];
    const auto = [tx('2026-11-03', 'Auto', 60, { category: 'Transport' }), tx('2026-12-03', 'Auto', 60, { category: 'Transport' })];
    const tiffin = [tx('2026-11-01', 'Tiffin', 2400, { category: 'Food' }), tx('2026-12-01', 'Tiffin', 2400, { category: 'Food' })];
    expect(findSubscriptions([...snack, ...auto, ...tiffin], [], today).map(f => f.title)).toEqual(['Tiffin']);
  });
});
