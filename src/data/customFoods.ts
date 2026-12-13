import type { CustomFood } from '../types/fitness';
import type { FoodEntry } from './indianFoods';

/**
 * The person's own foods, as entries the meal reader and the AI can use like the built-in table.
 * TitanFit registers them whenever they change; the reader checks them before the built-in foods,
 * so "chicken curry" saved with your own numbers beats the table's chicken curry.
 */
let entries: FoodEntry[] = [];
let byId = new Map<string, FoodEntry>();
let version = 0;

/** Lowercases and strips punctuation the way typed meals are cleaned, so a saved name matches what is typed. */
export const customAlias = (text: string) =>
  text
    .normalize('NFC')
    .toLowerCase()
    .replace(/[“”"'`’!?()[\]{}:।॥.,;+&/]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

/** A saved food as a table entry: one serving is its "piece", and also what a bowl, plate or cup of it means. */
export function customFoodEntry(food: CustomFood): FoodEntry {
  const grams = Math.max(1, food.servingGrams || 100);
  const per = (v: number) => Math.round(((Number(v) || 0) * 1000) / grams) / 10;
  const aliases = [...new Set([food.name, ...(food.aliases || [])].map(customAlias).filter(a => a.length >= 2))];
  return {
    id: food.id,
    name: food.name,
    aliases,
    per100: { kcal: per(food.calories), protein: per(food.protein), carbs: per(food.carbs), fats: per(food.fats) },
    serving: { unit: 'piece', grams, label: `${food.servingLabel || '1 serving'} (${Math.round(grams)} g)` },
    units: { piece: grams, bowl: grams, plate: grams, katori: grams, cup: grams, glass: grams, packet: grams, scoop: grams },
  };
}

export function registerCustomFoods(foods: readonly CustomFood[]) {
  entries = foods.filter(f => !f.deletedAt && f.name?.trim()).map(customFoodEntry);
  byId = new Map(entries.map(e => [e.id, e]));
  version += 1;
}

export const customFoodEntries = () => entries;
export const customFoodById = (id: string) => byId.get(id);
/** Changes whenever the saved foods change, so lookups built from them know to rebuild. */
export const customFoodsVersion = () => version;
