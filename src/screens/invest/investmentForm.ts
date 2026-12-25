import type { Investment } from '../../types';

/** The add / edit investment form, as typed (numbers are kept as text until saved). */
export type InvestmentForm = {
  name: string;
  platform: string;
  category: string;
  type: string;
  status: 'active' | 'completed';
  currentValue: string;
  totalInvested: string;
  monthlySip: string;
  notes: string;
  /** New holdings: record the amount as an investment entry today, taken from the balance. */
  deductNow: boolean;
  interestRate: string;
  tenureMonths: string;
  targetAmount: string;
  premium: string;
  premiumEvery: number;
  sumAssured: string;
  startDate: string;
  premiumsFrom: string;
  /** LIC: add the premiums missing from Daily Hisab when saving. */
  addMissing: boolean;
};

export const BLANK_INVESTMENT_FORM: InvestmentForm = Object.freeze({
  name: '',
  platform: 'Groww',
  category: 'Mutual Fund',
  type: 'SIP',
  status: 'active',
  currentValue: '',
  totalInvested: '',
  monthlySip: '',
  notes: '',
  deductNow: true,
  interestRate: '',
  tenureMonths: '',
  targetAmount: '',
  premium: '',
  premiumEvery: 12,
  sumAssured: '',
  startDate: '',
  premiumsFrom: '',
  addMissing: false,
});

/** The form filled in from a saved holding, for editing. */
export function formFromInvestment(inv: Investment): InvestmentForm {
  return {
    name: inv.name || '',
    // Keep it as saved: "Groww" here would quietly move a holding with no platform to Groww on save.
    platform: inv.platform || '',
    category: inv.category || 'Mutual Fund',
    type: inv.type || 'SIP',
    status: (inv.status as InvestmentForm['status']) || 'active',
    currentValue: inv.currentValue?.toString() || '',
    totalInvested: inv.totalInvested?.toString() || '',
    monthlySip: inv.monthlySip?.toString() || '',
    notes: '',
    deductNow: false,
    interestRate: inv.interestRate ? String(inv.interestRate) : '',
    tenureMonths: inv.tenureMonths ? String(inv.tenureMonths) : '',
    targetAmount: inv.targetAmount ? String(inv.targetAmount) : '',
    premium: inv.premium ? String(inv.premium) : '',
    premiumEvery: inv.premiumEvery || 12,
    sumAssured: inv.sumAssured ? String(inv.sumAssured) : '',
    startDate: inv.startDate || '',
    premiumsFrom: inv.premiumsFrom || '',
    addMissing: false,
  };
}
