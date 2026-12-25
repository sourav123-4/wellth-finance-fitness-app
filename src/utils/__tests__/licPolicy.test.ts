import { adoptLicEntries, bookedProfit, heldValue, isDone, detectInvestmentKind, guessPremiumEvery, holdingChangeForEntry, licPolicyFor, licPremiumPlan, missingPremiumEntries, pastPremiumsOnBalance, licPolicyName, paymentsFor, LIC_CATEGORY, looseLicEntries, premiumDueIn, premiumEveryIn, premiumEveryLabel, premiumPaidFor } from '../investmentEntry';
import { monthSummary, netOf, summariseLedger } from '../ledger';
import type { Investment } from '../../types';

const policy = (over: Partial<Investment>): Investment => ({
  id: 'p1', name: 'Jeevan Anand', category: LIC_CATEGORY, type: 'Premium', monthlySip: 0, totalInvested: 48000, currentValue: 48000,
  platform: 'LIC', startDate: '2026-01-10', status: 'active', premium: 12000, premiumEvery: 12, ...over,
});
const entry = (title: string, amount: number) => ({ title, amount, notes: '', type: 'investment' as const, date: '2026-12-02' });

describe('LIC policies', () => {
  it('links an LIC entry to the saved policy only when one exists', () => {
    expect(licPolicyFor(entry('LIC premium', 12000), [])).toBeUndefined();
    expect(licPolicyFor(entry('LIC premium', 12000), [policy({})])?.id).toBe('p1');
    expect(licPolicyFor(entry('Swiggy', 300), [policy({})])).toBeUndefined();
    expect(licPolicyFor(entry('LIC premium', 12000), [policy({ status: 'completed' })])).toBeUndefined();
  });

  it('picks the policy by name word, then by premium', () => {
    const list = [policy({}), policy({ id: 'p2', name: 'Jeevan Labh', premium: 5000 })];
    expect(licPolicyFor(entry('jeevan labh premium', 7000), list)?.id).toBe('p2');
    expect(licPolicyFor(entry('LIC premium', 5000), list)?.id).toBe('p2');
    expect(licPolicyFor(entry('LIC premium', 9999), list)?.id).toBe('p1');
  });

  it('adds a typed premium to the policy instead of making a new holding', () => {
    expect(holdingChangeForEntry(entry('LIC premium', 12000), [policy({})])).toEqual({ addToId: 'p1', amount: 12000 });
  });

  it('knows when the premium for this cycle is paid and when the next one falls due', () => {
    const yearly = policy({ lastPaidMonth: '2026-03' });
    expect(premiumPaidFor(yearly, '2026-12')).toBe(true);
    expect(premiumPaidFor(yearly, '2027-03')).toBe(false);
    expect(premiumDueIn(yearly, '2027-03')).toBe(true);
    expect(premiumDueIn(yearly, '2026-09')).toBe(false);
    const quarterly = policy({ premiumEvery: 3, lastPaidMonth: '2026-10' });
    expect(premiumPaidFor(quarterly, '2026-12')).toBe(true);
    expect(premiumPaidFor(quarterly, '2027-01')).toBe(false);
    expect(premiumDueIn(quarterly, '2027-01')).toBe(true);
    expect(premiumDueIn(policy({ premiumEvery: 6, startDate: '2026-06-01' }), '2026-12')).toBe(true);
  });

  it('labels how often it is paid', () => {
    expect(premiumEveryLabel(1)).toBe('a month');
    expect(premiumEveryLabel(3)).toBe('every 3 months');
    expect(premiumEveryLabel(12)).toBe('a year');
  });
});

describe('LIC as an investment', () => {
  it('reads LIC lines as investments, but not LIC loans', () => {
    expect(detectInvestmentKind('LIC premium 12000')?.kind).toBe('LIC');
    expect(detectInvestmentKind('jeevan anand 5000')?.kind).toBe('LIC');
    expect(detectInvestmentKind('LIC housing loan EMI 9000')).toBeNull();
    expect(detectInvestmentKind('public library fee')).toBeNull();
  });

  it('makes a new policy from the first LIC entry', () => {
    const change = holdingChangeForEntry({ title: 'LIC premium quarterly', amount: 3000, notes: '', type: 'investment', date: '2026-12-02' }, []);
    expect(change && 'create' in change ? change.create : null).toMatchObject({
      name: 'LIC policy', category: LIC_CATEGORY, premium: 3000, premiumEvery: 3, totalInvested: 3000, lastPaidMonth: '2026-12', platform: 'LIC',
    });
  });

  it('names the policy and reads how often it is paid', () => {
    expect(licPolicyName('jeevan anand premium 5000')).toBe('Jeevan Anand');
    expect(licPolicyName('LIC 5000 paid')).toBe('LIC policy');
    expect(premiumEveryIn('lic monthly 900')).toBe(1);
    expect(premiumEveryIn('lic half yearly')).toBe(6);
    expect(premiumEveryIn('lic premium')).toBe(12);
    expect(guessPremiumEvery(['2026-01-05', '2026-04-05', '2026-07-06', '2026-10-05'])).toBe(3);
    expect(guessPremiumEvery(['2025-03-01', '2026-03-02'])).toBe(12);
    expect(guessPremiumEvery(['2026-03-01'])).toBe(12);
  });
});

describe('adoptLicEntries', () => {
  const t = (id: string, title: string, amount: number, date: string, over: object = {}) =>
    ({ id, title, amount, date, category: 'Bills', type: 'expense', paymentMethod: 'UPI', ...over }) as any;

  it('moves LIC bills into one new policy and keeps everything else', () => {
    const transactions = [
      t('a', 'LIC premium', 6000, '2026-06-10'),
      t('b', 'lic', 6000, '2025-12-09'),
      t('c', 'LIC housing loan EMI', 9000, '2026-06-01', { type: 'emi' }),
      t('d', 'Groceries', 300, '2026-06-02'),
      t('e', 'LIC premium', 6000, '2026-12-08', { type: 'investment', link: { kind: 'investment', id: 'x' } }),
    ];
    expect(looseLicEntries(transactions).map(x => x.id)).toEqual(['a', 'b']);
    const result = adoptLicEntries({ transactions, investments: [] }, 'new1')!;
    expect(result.moved).toBe(2);
    expect(result.total).toBe(12000);
    const policy = result.investments.find(i => i.id === 'new1')!;
    expect(policy).toMatchObject({ category: LIC_CATEGORY, totalInvested: 12000, currentValue: 12000, premium: 6000, premiumEvery: 6, lastPaidMonth: '2026-06', startDate: '2025-12-09' });
    const a = result.transactions.find(x => x.id === 'a')!;
    expect(a).toMatchObject({ type: 'investment', category: 'Investment', link: { kind: 'investment', id: 'new1' } });
    expect(result.transactions.find(x => x.id === 'c')!.type).toBe('emi');
    expect(result.transactions.find(x => x.id === 'd')!.type).toBe('expense');
  });

  it('adds them to a saved policy when there is one', () => {
    const result = adoptLicEntries({ transactions: [t('a', 'LIC premium', 12000, '2026-03-01')], investments: [policy({ lastPaidMonth: '2026-01' })] }, 'new1')!;
    expect(result.investments).toHaveLength(1);
    expect(result.investments[0]).toMatchObject({ id: 'p1', totalInvested: 60000, lastPaidMonth: '2026-03' });
    expect(result.names).toEqual(['Jeevan Anand']);
  });

  it('does nothing when there are no LIC bills', () => {
    expect(adoptLicEntries({ transactions: [t('d', 'Groceries', 300, '2026-06-02')], investments: [] }, 'n')).toBeNull();
  });
});

describe('licPremiumPlan', () => {
  it('counts yearly premiums from the start, keeping the ones in Daily Hisab (paid a little early)', () => {
    const plan = licPremiumPlan(
      { startDate: '2023-02-10', premium: 12000, premiumEvery: 12 },
      [{ amount: 12000, date: '2024-01-28' }, { amount: 12000, date: '2025-02-10' }, { amount: 12100, date: '2026-01-30' }],
      '2026-12-25',
    );
    expect(plan).toEqual({ count: 4, recorded: 3, missing: ['2023-02-10'], total: 48100 });
  });

  it('starts from when the money started being cut, not the commencement', () => {
    const plan = licPremiumPlan(
      { startDate: '2023-02-10', premiumsFrom: '2024-01-05', premium: 1000, premiumEvery: 1 },
      [{ amount: 1000, date: '2026-11-05' }, { amount: 1000, date: '2026-12-05' }],
      '2026-12-25',
    );
    expect(plan.count).toBe(36);
    expect(plan.recorded).toBe(2);
    expect(plan.missing).toHaveLength(34);
    expect(plan.missing[0]).toBe('2024-01-05');
    expect(plan.missing[33]).toBe('2026-10-05');
    expect(plan.total).toBe(36000);
  });

  it('keeps the day inside short months and skips premiums not due yet', () => {
    const plan = licPremiumPlan({ startDate: '2026-01-31', premium: 500, premiumEvery: 1 }, [], '2026-04-29');
    expect(plan.missing).toEqual(['2026-01-31', '2026-02-28', '2026-03-31']);
  });

  it('gives nothing for a start date in the future or missing', () => {
    expect(licPremiumPlan({ startDate: '2027-03-01', premium: 1000, premiumEvery: 12 }, [], '2026-12-25').count).toBe(0);
    expect(licPremiumPlan({ startDate: '', premium: 1000, premiumEvery: 12 }, [], '2026-12-25').count).toBe(0);
  });

  it('makes linked entries for the missing premiums', () => {
    const inv = { id: 'p1', name: 'Jeevan Anand', category: LIC_CATEGORY, type: 'Premium', monthlySip: 0, totalInvested: 0, currentValue: 0, platform: 'LIC', startDate: '2026-09-15', premium: 2000, premiumEvery: 3 };
    const txs = [{ id: 'a', date: '2026-09-15', title: 'LIC', amount: 2000, category: 'Investment', type: 'investment', paymentMethod: 'UPI', link: { kind: 'investment', id: 'p1' } }] as any;
    const entries = missingPremiumEntries(inv, txs, '2026-12-25', k => `n${k}`);
    expect(entries).toEqual([
      { id: 'n0', date: '2026-12-15', title: 'LIC premium - Jeevan Anand', amount: 2000, category: 'Investment', type: 'investment', paymentMethod: 'Auto-Debit', link: { kind: 'investment', id: 'p1' } },
    ]);
  });

  it('finds the premiums paid towards a policy', () => {
    const txs = [
      { id: 'a', type: 'investment', amount: 5, link: { kind: 'investment', id: 'p1' } },
      { id: 'b', type: 'investment', amount: 5, link: { kind: 'investment', id: 'p2' } },
      { id: 'c', type: 'expense', amount: 5 },
    ] as any;
    expect(paymentsFor('p1', txs).map((t: any) => t.id)).toEqual(['a']);
  });
});

describe('premiums from earlier months stay off the balance', () => {
  const inv = { id: 'p1', name: 'Jeevan Anand', category: LIC_CATEGORY, type: 'Premium', monthlySip: 0, totalInvested: 0, currentValue: 0, platform: 'LIC', startDate: '2026-10-05', premium: 1000, premiumEvery: 1 };

  it('marks added entries for earlier months, not this month', () => {
    const entries = missingPremiumEntries(inv, [], '2026-12-25', k => `n${k}`);
    expect(entries.map(e => [e.date, !!e.offBalance])).toEqual([['2026-10-05', true], ['2026-11-05', true], ['2026-12-05', false]]);
    const ledger = summariseLedger(entries);
    expect(monthSummary(ledger, '2026-10').totals.investment).toBe(1000);
    expect(netOf(monthSummary(ledger, '2026-10').totals)).toBe(0);
    expect(netOf(ledger.allTime)).toBe(-1000);
  });

  it('fixes entries added before, by the month they were added', () => {
    const added = new Date(2026, 11, 25, 20, 45).getTime();
    const tx = (id: string, date: string, over: object = {}) => ({ id, date, title: 'LIC premium - X', amount: 1000, category: 'Investment', type: 'investment', paymentMethod: 'Auto-Debit', link: { kind: 'investment', id: 'p1' }, ...over }) as any;
    const fixed = pastPremiumsOnBalance([
      tx(`${added}-lic-0`, '2024-01-05'),
      tx(`${added}-lic-1`, '2026-12-05'),
      tx(`${added}-lic-2`, '2024-02-05', { offBalance: true }),
      tx('123-abc', '2024-01-05'),
    ]);
    expect(fixed?.map(t => t.id)).toEqual([`${added}-lic-0`]);
    expect(fixed?.[0].offBalance).toBe(true);
    expect(pastPremiumsOnBalance([tx('123-abc', '2024-01-05')])).toBeNull();
  });
});

describe('done holdings', () => {
  it('are not held any more and keep only their profit', () => {
    const done = { status: 'completed' as const, currentValue: 13000, totalInvested: 10000 };
    const active = { status: 'active' as const, currentValue: 5200, totalInvested: 5000 };
    expect(isDone(done)).toBe(true);
    expect(heldValue(done)).toBe(0);
    expect(heldValue(active)).toBe(5200);
    expect(bookedProfit(done)).toBe(3000);
    expect(bookedProfit({ currentValue: 9000.5, totalInvested: 10000 })).toBe(-999.5);
  });
});
