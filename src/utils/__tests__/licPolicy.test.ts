import { holdingChangeForEntry, licPolicyFor, LIC_CATEGORY, premiumDueIn, premiumEveryLabel, premiumPaidFor } from '../investmentEntry';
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
