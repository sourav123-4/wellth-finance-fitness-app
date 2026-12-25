import { FD_CATEGORY, LIC_CATEGORY, PPF_CATEGORY, RD_CATEGORY, SAVINGS_BOX_CATEGORY } from '../../utils/investmentEntry';

/** One colour per kind of investment, biggest first; the same order in the top bar and the Allocation tab. */
export const ALLOCATION_COLORS = ['#38bdf8', '#a78bfa', '#fbbf24', '#34d399', '#f472b6'];

export type AssetTheme = { bg: string; lightBg: string; color: string; emoji: string };

/** The colours and emoji of a holding's card, from its kind, then words in its platform or name. */
export function assetTheme(dark: boolean, category?: string, platform?: string, name?: string): AssetTheme {
  const text = `${category || ''} ${platform || ''} ${name || ''}`.toLowerCase();
  if (category === FD_CATEGORY || category === RD_CATEGORY) {
    return { bg: '#2563eb', lightBg: dark ? '#1e1b4b' : '#dbeafe', color: '#3b82f6', emoji: '🏦' };
  }
  if (category === PPF_CATEGORY) {
    return { bg: '#0d9488', lightBg: dark ? '#042f2e' : '#ccfbf1', color: '#14b8a6', emoji: '🛡️' };
  }
  if (category === LIC_CATEGORY) {
    return { bg: '#4f46e5', lightBg: dark ? '#1e1b4b' : '#e0e7ff', color: '#6366f1', emoji: '☂️' };
  }
  if (category === SAVINGS_BOX_CATEGORY) {
    return { bg: '#db2777', lightBg: dark ? '#500724' : '#fce7f3', color: '#ec4899', emoji: '🐷' };
  }
  if (text.includes('hospital') || text.includes('pharma') || text.includes('health')) {
    return { bg: '#0891b2', lightBg: dark ? '#083344' : '#cffafe', color: '#06b6d4', emoji: '🏥' };
  }
  if (text.includes('ipo')) {
    return { bg: '#0284c7', lightBg: dark ? '#082f49' : '#e0f2fe', color: '#0284c7', emoji: '🚀' };
  }
  if (text.includes('f&o') || text.includes('option') || text.includes('deriv') || text.includes('trading')) {
    return { bg: '#d97706', lightBg: dark ? '#451a03' : '#fef3c7', color: '#f59e0b', emoji: '⚡' };
  }
  if (text.includes('bluechip') || text.includes('tata') || text.includes('hdfc') || text.includes('sbi')) {
    return { bg: '#2563eb', lightBg: dark ? '#1e1b4b' : '#dbeafe', color: '#3b82f6', emoji: '💎' };
  }
  if (text.includes('mutual') || text.includes('mf') || text.includes('fund') || text.includes('index')) {
    return { bg: '#7c3aed', lightBg: dark ? '#2e1065' : '#ede9fe', color: '#8b5cf6', emoji: '📊' };
  }
  if (text.includes('equity') || text.includes('stock')) {
    return { bg: '#059669', lightBg: dark ? '#064e3b' : '#d1fae5', color: '#10b981', emoji: '📈' };
  }
  if (text.includes('crypto') || text.includes('gold') || text.includes('silver')) {
    return { bg: '#ca8a04', lightBg: dark ? '#422006' : '#fef9c3', color: '#eab308', emoji: '🪙' };
  }
  return { bg: '#059669', lightBg: dark ? '#064e3b' : '#d1fae5', color: '#10b981', emoji: '💼' };
}
