import type { Investment } from '../../types';
import { allocationBy, bestHolding, byKind, byPlatform, listHoldings, platformNames, portfolioStats, projectGrowth, sharePercent } from '../portfolio';
import { LIC_CATEGORY, SAVINGS_BOX_CATEGORY } from '../investmentEntry';
import { BLANK_INVESTMENT_FORM, formFromInvestment } from '../../screens/invest/investmentForm';

const inv = (id: string, over: Partial<Investment> = {}): Investment => ({
  id,
  name: id,
  category: 'Mutual Fund',
  type: 'SIP',
  monthlySip: 0,
  totalInvested: 1000,
  currentValue: 1000,
  platform: 'Groww',
  startDate: '2026-01-01',
  status: 'active',
  ...over,
});

const holdings = [
  inv('Done fund', { status: 'completed', totalInvested: 10000, currentValue: 14000, platform: 'Zerodha' }),
  inv('Axis', { totalInvested: 5000, currentValue: 6000, monthlySip: 1000 }),
  inv('Done share', { status: 'completed', category: 'Stocks', totalInvested: 2000, currentValue: 1600, platform: 'zerodha' }),
  inv('Box', { category: SAVINGS_BOX_CATEGORY, platform: '', totalInvested: 800, currentValue: 800 }),
  inv('Policy', { category: LIC_CATEGORY, platform: 'LIC', totalInvested: 12000, currentValue: 12000 }),
];

describe('portfolioStats', () => {
  it('counts only what is still invested, and nets the profit and loss of done holdings', () => {
    const s = portfolioStats(holdings);
    expect(s.totalCurrent).toBe(6000 + 800 + 12000);
    expect(s.totalInvested).toBe(5000 + 800 + 12000);
    expect(s.netGain).toBe(1000);
    expect(s.booked).toBe(4000 - 400);
    expect(s.totalMonthlySip).toBe(1000);
    expect(s).toMatchObject({ holdingsCount: 5, activeCount: 3, doneCount: 2, activeSipCount: 1, isPositive: true });
  });

  it('is empty without holdings', () => {
    expect(portfolioStats([])).toMatchObject({ totalCurrent: 0, returnPercent: 0, holdingsCount: 0, booked: 0 });
  });
});

describe('listHoldings', () => {
  const all = { status: 'all' as const, platform: 'all', query: '' };

  it('lists active holdings first and done ones at the bottom, each in its own order', () => {
    expect(listHoldings(holdings, all).map(i => i.id)).toEqual(['Axis', 'Box', 'Policy', 'Done fund', 'Done share']);
  });

  it('filters by status, platform (any case) and search', () => {
    expect(listHoldings(holdings, { ...all, status: 'active' }).map(i => i.id)).toEqual(['Axis', 'Box', 'Policy']);
    expect(listHoldings(holdings, { ...all, status: 'completed' }).map(i => i.id)).toEqual(['Done fund', 'Done share']);
    expect(listHoldings(holdings, { ...all, platform: 'ZERODHA' }).map(i => i.id)).toEqual(['Done fund', 'Done share']);
    expect(listHoldings(holdings, { ...all, query: ' stocks ' }).map(i => i.id)).toEqual(['Done share']);
  });
});

describe('allocation and best holding', () => {
  it('splits what is still invested by kind and platform, biggest first', () => {
    const total = portfolioStats(holdings).totalCurrent;
    expect(allocationBy(holdings, byKind, total).map(r => [r.name, r.value])).toEqual([[LIC_CATEGORY, 12000], ['Mutual Fund', 6000], [SAVINGS_BOX_CATEGORY, 800]]);
    expect(allocationBy(holdings, byPlatform, total).map(r => r.name)).toEqual(['LIC', 'Groww', 'Home']);
    expect(allocationBy(holdings, byKind, total)[0].percent).toBe('63.8');
  });

  it('picks the best return among active funds and shares only', () => {
    expect(bestHolding(holdings)).toEqual({ name: 'Axis', pct: 20 });
    expect(bestHolding([holdings[0], holdings[3]])).toBeNull();
  });

  it('names each platform once', () => {
    expect(platformNames(holdings)).toEqual(['Zerodha', 'Groww', 'Home', 'LIC']);
  });

  it('shows slivers as <1%', () => {
    expect(sharePercent(1, 500)).toBe('<1%');
    expect(sharePercent(0, 500)).toBe('0%');
    expect(sharePercent(250, 500)).toBe('50%');
  });
});

describe('projectGrowth', () => {
  it('grows funds at 12% and LIC at 5%, leaving out savings boxes and done holdings', () => {
    const p = projectGrowth(holdings, 1);
    // Axis 6,000 at 12% + its 1,000 SIP for 12 months, LIC 12,000 at 5%.
    const sip = 1000 * ((Math.pow(1.01, 12) - 1) / 0.01) * 1.01;
    expect(p.value).toBeCloseTo(6000 * 1.12 + sip + 12000 * 1.05, 6);
    expect(p.gain).toBeCloseTo(p.value - (6000 + 12000 + 12000), 6);
    expect(projectGrowth([holdings[0], holdings[3]], 5)).toEqual({ value: 0, gain: 0 });
  });
});

describe('investment form', () => {
  it('fills from a saved holding and starts blank for a new one', () => {
    const form = formFromInvestment(inv('X', { platform: '', premium: 5000, premiumEvery: 3, premiumsFrom: '2024-01-05', status: 'completed' }));
    expect(form).toMatchObject({ name: 'X', platform: '', premium: '5000', premiumEvery: 3, premiumsFrom: '2024-01-05', status: 'completed', deductNow: false, addMissing: false });
    expect(BLANK_INVESTMENT_FORM).toMatchObject({ platform: 'Groww', status: 'active', deductNow: true, premiumEvery: 12 });
  });
});
