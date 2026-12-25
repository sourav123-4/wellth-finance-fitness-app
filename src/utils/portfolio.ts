import type { Investment } from '../types';
import {
  bookedProfit,
  FD_CATEGORY,
  heldValue,
  isDone,
  isLic,
  isRunningSip,
  isSavingsBox,
  platformLabel,
  PPF_CATEGORY,
  RD_CATEGORY,
} from './investmentEntry';

/** Growth tab: 12% a year, the usual long-run guess for equity funds. Deposits use their own rate. */
export const GROWTH_RATE = 0.12;
/** An LIC endowment policy returns roughly 5% a year. */
const LIC_GROWTH_RATE = 0.05;

export type PortfolioStats = {
  /** Value of what is still invested (done holdings were taken out). */
  totalCurrent: number;
  totalInvested: number;
  /** Monthly SIPs still being paid into. */
  totalMonthlySip: number;
  activeSipCount: number;
  netGain: number;
  returnPercent: number;
  isPositive: boolean;
  holdingsCount: number;
  activeCount: number;
  doneCount: number;
  /** Profit (or loss, below 0) booked on done holdings. */
  booked: number;
};

/** Portfolio totals: done holdings were taken out, so only their profit is kept, apart from what is still invested. */
export function portfolioStats(investments: readonly Investment[]): PortfolioStats {
  let totalCurrent = 0;
  let totalInvested = 0;
  let totalMonthlySip = 0;
  let activeSipCount = 0;
  let booked = 0;
  let doneCount = 0;

  for (const inv of investments) {
    if (isDone(inv)) {
      doneCount += 1;
      if (!isSavingsBox(inv)) booked += bookedProfit(inv);
      continue;
    }
    const cur = Number(inv.currentValue) || 0;
    totalCurrent += cur;
    totalInvested += Number(inv.totalInvested) || cur;
    const sip = Number(inv.monthlySip) || 0;
    if (sip > 0 && isRunningSip(inv)) {
      totalMonthlySip += sip;
      activeSipCount += 1;
    }
  }

  const netGain = totalCurrent - totalInvested;
  return {
    totalCurrent,
    totalInvested,
    totalMonthlySip,
    activeSipCount,
    netGain,
    returnPercent: totalInvested > 0 ? (netGain / totalInvested) * 100 : 0,
    isPositive: netGain >= 0,
    holdingsCount: investments.length,
    activeCount: investments.length - doneCount,
    doneCount,
    booked,
  };
}

export type AllocationRow = { name: string; value: number; percent: string };

/** What is still invested, grouped by `keyOf` (kind, platform...), biggest first. */
export function allocationBy(investments: readonly Investment[], keyOf: (inv: Investment) => string, total: number): AllocationRow[] {
  const map: Record<string, number> = {};
  for (const inv of investments) {
    const key = keyOf(inv);
    map[key] = (map[key] || 0) + heldValue(inv);
  }
  const base = total || 1;
  return Object.entries(map)
    .filter(([, value]) => value > 0)
    .sort((a, b) => b[1] - a[1])
    .map(([name, value]) => ({ name, value, percent: ((value / base) * 100).toFixed(1) }));
}

export const byKind = (inv: Investment) => inv.category || 'Mutual Fund';
export const byPlatform = (inv: Investment) => platformLabel(inv);

/** The holding growing fastest, by return on what was put in (savings boxes, LIC and done ones have none to compare). */
export function bestHolding(investments: readonly Investment[]): { name: string; pct: number } | null {
  let best: { name: string; pct: number } | null = null;
  for (const inv of investments) {
    if (isSavingsBox(inv) || isLic(inv) || isDone(inv)) continue;
    const invested = Number(inv.totalInvested) || 0;
    const current = Number(inv.currentValue) || 0;
    if (invested <= 0 || current <= 0) continue;
    const pct = ((current - invested) / invested) * 100;
    if (!best || pct > best.pct) best = { name: inv.name || 'Holding', pct };
  }
  return best;
}

/** Counted in the growth projection: not a savings box (cash) and not done (taken out). */
export const growsInProjection = (inv: Investment) => !isSavingsBox(inv) && !isDone(inv);

/**
 * What the holdings could be worth in `years`. A savings box is cash and a done holding was taken
 * out, so both are left out; an FD, RD or PPF grows at its own rate, LIC at 5%, the rest at 12%.
 * Today's value compounds yearly, a running SIP monthly (paid at the start of the month), as common
 * SIP calculators do.
 */
export function projectGrowth(investments: readonly Investment[], years: number): { value: number; gain: number } {
  const months = years * 12;
  let value = 0;
  let putIn = 0;
  for (const inv of investments) {
    if (!growsInProjection(inv)) continue;
    const deposit = inv.category === FD_CATEGORY || inv.category === RD_CATEGORY || inv.category === PPF_CATEGORY;
    const rate = isLic(inv) ? LIC_GROWTH_RATE : deposit && Number(inv.interestRate) > 0 ? Number(inv.interestRate) / 100 : GROWTH_RATE;
    const r = rate / 12;
    const current = Number(inv.currentValue) || 0;
    const sip = isRunningSip(inv) ? Number(inv.monthlySip) || 0 : 0;
    value += current * Math.pow(1 + rate, years) + (sip > 0 ? sip * ((Math.pow(1 + r, months) - 1) / r) * (1 + r) : 0);
    putIn += current + sip * months;
  }
  return { value, gain: value - putIn };
}

/** "<1%" for a sliver, else the whole percent. */
export function sharePercent(value: number, total: number) {
  const pct = total > 0 ? (value / total) * 100 : 0;
  return pct > 0 && pct < 1 ? '<1%' : `${Math.round(pct)}%`;
}

/** The platform names the holding cards show, each once whatever its case. */
export function platformNames(investments: readonly Investment[]): string[] {
  const byKey = new Map<string, string>();
  for (const inv of investments) {
    const label = platformLabel(inv);
    if (!byKey.has(label.toLowerCase())) byKey.set(label.toLowerCase(), label);
  }
  return [...byKey.values()];
}

export type HoldingFilter = { status: 'all' | 'active' | 'completed'; platform: string; query: string };

/**
 * The holdings to list: by status, platform and search, with active ones first and done ones at the
 * bottom (each group keeps its own order).
 */
export function listHoldings(investments: readonly Investment[], { status, platform, query }: HoldingFilter): Investment[] {
  const q = query.toLowerCase().trim();
  const wanted = platform.toLowerCase();
  const list = investments.filter(inv => {
    if (status === 'active' && isDone(inv)) return false;
    if (status === 'completed' && !isDone(inv)) return false;
    if (platform !== 'all' && platformLabel(inv).toLowerCase() !== wanted) return false;
    if (q && !(inv.name?.toLowerCase().includes(q) || platformLabel(inv).toLowerCase().includes(q) || inv.category?.toLowerCase().includes(q))) return false;
    return true;
  });
  return [...list.filter(inv => !isDone(inv)), ...list.filter(isDone)];
}
