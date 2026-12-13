import type { FoodAnalysisResult } from './nutritionAiService';
import type { MealItem } from '../utils/mealParser';

/**
 * Packaged food by barcode from Open Food Facts, a free public food database. Only the barcode
 * number is sent. Nutrition comes from the label data there, so there is no AI guessing.
 */
const OFF_URL = 'https://world.openfoodfacts.org/api/v2/product/';
const FIELDS = 'product_name,product_name_en,brands,quantity,serving_size,serving_quantity,nutriments';

export class BarcodeNotFoundError extends Error {
  constructor(public readonly code: string) {
    super('not-found');
  }
}

const n = (v: unknown) => {
  const x = Number(v);
  return Number.isFinite(x) && x >= 0 ? x : 0;
};
const round1 = (v: number) => Math.round(v * 10) / 10;

/** Turns an Open Food Facts product into a meal result for one serving (or 100 g when the pack gives no serving). */
export function resultFromProduct(code: string, product: Record<string, any> | null | undefined): FoodAnalysisResult | null {
  const nut = product?.nutriments;
  if (!product || !nut) return null;
  // Energy per 100 g in kcal; some labels only give kJ.
  let kcal100 = n(nut['energy-kcal_100g']);
  if (!kcal100 && n(nut.energy_100g)) kcal100 = n(nut.energy_100g) / 4.184;
  const protein100 = n(nut.proteins_100g);
  const carbs100 = n(nut.carbohydrates_100g);
  const fats100 = n(nut.fat_100g);
  if (!kcal100 && !protein100 && !carbs100 && !fats100) return null;
  // Crowd-entered data has slips (a per-serving figure typed as per 100 g): calories far from what
  // protein, carbs and fat add up to are replaced by that sum.
  const fromMacros = protein100 * 4 + carbs100 * 4 + fats100 * 9;
  if (fromMacros > 0 && (!kcal100 || Math.abs(kcal100 - fromMacros) / fromMacros > 0.25)) kcal100 = fromMacros;

  const serving = n(product.serving_quantity);
  const grams = serving > 0 && serving <= 1000 ? serving : 100;
  const k = grams / 100;
  const brand = String(product.brands || '').split(',')[0].trim();
  const title = String(product.product_name_en || product.product_name || '').trim() || `Packet ${code}`;
  const name = brand && !title.toLowerCase().includes(brand.toLowerCase()) ? `${brand} ${title}` : title;
  const amount = serving > 0 && product.serving_size ? `1 serving (${String(product.serving_size).trim()})` : `${Math.round(grams)} g`;
  const item: MealItem = {
    name,
    amount,
    grams: Math.round(grams),
    calories: Math.round(kcal100 * k),
    protein: round1(protein100 * k),
    carbs: round1(carbs100 * k),
    fats: round1(fats100 * k),
  };
  const pack = product.quantity ? ` Pack: ${String(product.quantity).trim()}.` : '';
  return {
    name,
    portion: amount,
    calories: item.calories,
    protein: item.protein,
    carbs: item.carbs,
    fats: item.fats,
    confidenceScore: 95,
    detectedItems: [`${name} · ${amount} · ${item.calories} kcal`],
    items: [item],
    healthNote: `From the label data for barcode ${code}.${pack} Ate more or less? Use the amount buttons below.`,
  };
}

/** Looks a barcode up. Throws BarcodeNotFoundError when the database has no nutrition for it. */
export async function lookupBarcode(code: string, timeoutMs = 10000): Promise<FoodAnalysisResult> {
  const clean = code.replace(/\D/g, '');
  if (clean.length < 8) throw new BarcodeNotFoundError(code);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(`${OFF_URL}${clean}.json?fields=${FIELDS}`, {
      headers: { 'User-Agent': 'Wellth/1.0 (personal food log)' },
      signal: controller.signal,
    });
    if (res.status === 404) throw new BarcodeNotFoundError(clean);
    if (!res.ok) throw new Error(`lookup ${res.status}`);
    const data = await res.json();
    const result = data?.status === 1 ? resultFromProduct(clean, data.product) : null;
    if (!result) throw new BarcodeNotFoundError(clean);
    return result;
  } finally {
    clearTimeout(timer);
  }
}
