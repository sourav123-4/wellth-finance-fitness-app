import { weeklyFoodReport, weightChange } from '../fitnessNudges';
import type { FoodMealLog, WeightEntry } from '../../types/fitness';

let n = 0;
const meal = (date: string, protein: number, calories = 500): FoodMealLog => ({ id: `m${++n}`, name: 'Meal', mealType: 'lunch', calories, protein, carbs: 0, fats: 0, portion: '1', timestamp: 0, date });
const w = (date: string, weightKg: number): WeightEntry => ({ id: date, date, weightKg });

describe('weekly food report', () => {
  const wed = new Date(2026, 11, 16, 9); // Wednesday; report on Sunday the 20th
  const meals = ['2026-12-14', '2026-12-15', '2026-12-16'].flatMap(d => [meal(d, 60, 1000), meal(d, 40, 1100)]);
  it('sums the week for Sunday 8 pm', () => {
    const r = weeklyFoodReport(meals, [w('2026-12-10', 59), w('2026-12-16', 59.4)], { targetCalories: 2110, targetProteinGrams: 118, targetWeightKg: 75 }, wed)!;
    expect(r.id).toBe('fit-week-2026-12-20');
    expect(new Date(r.at)).toEqual(new Date(2026, 11, 20, 20, 0, 0, 0));
    expect(r.body).toBe('Average 2,100 kcal a day (target 2,110), protein 100 g (target 118 g). Protein target met on 0 of 3 days logged. Weight 59.0 → 59.4 kg (goal 75 kg).');
  });
  it('needs three days of food', () => {
    expect(weeklyFoodReport(meals.slice(0, 4), [], { targetCalories: 2110, targetProteinGrams: 118, targetWeightKg: 75 }, wed)).toBeNull();
  });
  it('reports weight only with two weigh-ins', () => {
    expect(weightChange([w('2026-12-15', 60)], '2026-12-14', '2026-12-20')).toBe('');
  });
});
