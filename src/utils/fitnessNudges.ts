import type { FoodMealLog, UserProfile, WeightEntry } from '../types/fitness';
import type { FitnessReminder } from './fitnessReminderPlan';
import { localDateISO } from './date';
import { groupIN } from './fastFormat';

const sum = (meals: FoodMealLog[], key: 'calories' | 'protein') => meals.reduce((s, m) => s + (Number(m[key]) || 0), 0);

/**
 * The week in food, at 8 pm on Sunday: average calories and protein against the targets, days
 * the protein target was met, and the change in weight. Needs at least 3 days with food logged.
 */
export function weeklyFoodReport(
  meals: FoodMealLog[],
  weights: WeightEntry[],
  profile: Pick<UserProfile, 'targetCalories' | 'targetProteinGrams' | 'targetWeightKg'>,
  now: Date,
): FitnessReminder | null {
  const daysToSunday = (7 - now.getDay()) % 7;
  let at = new Date(now.getFullYear(), now.getMonth(), now.getDate() + daysToSunday, 20, 0, 0, 0);
  if (at.getTime() <= now.getTime()) at = new Date(at.getFullYear(), at.getMonth(), at.getDate() + 7, 20, 0, 0, 0);
  const days = Array.from({ length: 7 }, (_, i) => localDateISO(new Date(at.getFullYear(), at.getMonth(), at.getDate() - 6 + i)));
  const byDay = days.map(d => meals.filter(m => m.date === d)).filter(list => list.length);
  if (byDay.length < 3) return null;
  const avgKcal = Math.round(byDay.reduce((s, list) => s + sum(list, 'calories'), 0) / byDay.length);
  const avgProtein = Math.round(byDay.reduce((s, list) => s + sum(list, 'protein'), 0) / byDay.length);
  const pTarget = Number(profile.targetProteinGrams) || 0;
  const kTarget = Number(profile.targetCalories) || 0;
  const hit = pTarget ? byDay.filter(list => sum(list, 'protein') >= pTarget * 0.9).length : 0;
  const parts = [
    `Average ${groupIN(avgKcal)} kcal a day${kTarget ? ` (target ${groupIN(kTarget)})` : ''}, protein ${avgProtein} g${pTarget ? ` (target ${pTarget} g)` : ''}.`,
    pTarget ? `Protein target met on ${hit} of ${byDay.length} days logged.` : '',
    weightChange(weights, days[0], days[6], profile.targetWeightKg),
  ].filter(Boolean);
  return { id: `fit-week-${days[6]}`, title: 'Your week in food', body: parts.join(' '), at: at.getTime() };
}

/** "Weight 59.0 → 59.4 kg (goal 75 kg)." over the dates given, or '' without two weigh-ins. */
export function weightChange(weights: WeightEntry[], from: string, to: string, goal?: number): string {
  const sorted = [...weights].filter(w => w.weightKg > 0).sort((a, b) => (a.date < b.date ? -1 : 1));
  const before = [...sorted].reverse().find(w => w.date <= from) || sorted.find(w => w.date >= from && w.date <= to);
  const last = [...sorted].reverse().find(w => w.date <= to);
  if (!before || !last || before === last) return '';
  return `Weight ${before.weightKg.toFixed(1)} → ${last.weightKg.toFixed(1)} kg${goal ? ` (goal ${goal} kg)` : ''}.`;
}
