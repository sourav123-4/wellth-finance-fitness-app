import { MealType } from '../types/fitness';
import { getActiveGeminiApiKey } from './geminiAiService';
import { geminiGenerateContent, groqChatViaProxy, isAiProxyAvailable } from './aiProxy';
import { GEMINI_FAST_MODELS, GEMINI_SMART_MODELS, thinkingConfigFor } from '../config/aiModels';
import { INDIAN_FOODS, foodById, nutritionFor } from '../data/indianFoods';
import { customFoodEntries } from '../data/customFoods';
import { MealItem, ParsedMeal, itemLabel, mealTotals, parseMeal } from '../utils/mealParser';

export interface FoodAnalysisResult {
  name: string;
  portion: string;
  calories: number;
  protein: number;
  carbs: number;
  fats: number;
  confidenceScore: number;
  detectedItems: string[];
  imageUri?: string;
  healthNote?: string;
  /** Each food with its amount and nutrition; the totals above are their sum. */
  items?: MealItem[];
}

export interface PresetFoodMeal {
  id: string;
  name: string;
  category: string;
  portion: string;
  calories: number;
  protein: number;
  carbs: number;
  fats: number;
  imageUri: string;
  mealType: MealType;
}

// 8 Verified Popular Fitness Meals with High-Resolution Photos
export const PRESET_FITNESS_MEALS: PresetFoodMeal[] = [
  {
    id: 'meal_chicken_rice',
    name: 'Grilled Chicken Breast & Basmati Rice',
    category: 'High Protein Clean Carb',
    portion: '200g chicken + 150g rice + broccoli',
    calories: 485,
    protein: 52,
    carbs: 48,
    fats: 8,
    imageUri: 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=600&auto=format&fit=crop&q=80',
    mealType: 'lunch',
  },
  {
    id: 'meal_eggs_toast',
    name: '3 Whole Eggs & Sourdough Toast',
    category: 'Breakfast Power Fuel',
    portion: '3 large eggs + 2 slices sourdough',
    calories: 390,
    protein: 24,
    carbs: 32,
    fats: 18,
    imageUri: 'https://images.unsplash.com/photo-1525351484163-7529414344d8?w=600&auto=format&fit=crop&q=80',
    mealType: 'breakfast',
  },
  {
    id: 'meal_whey_shake',
    name: 'Whey Isolate Shake & Banana',
    category: 'Post-Workout Hypertrophy',
    portion: '1 scoop whey (30g) + 300ml milk + 1 banana',
    calories: 340,
    protein: 36,
    carbs: 38,
    fats: 4,
    imageUri: 'https://images.unsplash.com/photo-1550547660-d9450f859349?w=600&auto=format&fit=crop&q=80',
    mealType: 'snack',
  },
  {
    id: 'meal_paneer_roti',
    name: 'Paneer Bhurji & 2 Whole Wheat Rotis',
    category: 'Vegetarian High Protein',
    portion: '150g fresh paneer + 2 rotis + salad',
    calories: 495,
    protein: 28,
    carbs: 42,
    fats: 22,
    imageUri: 'https://images.unsplash.com/photo-1565557623262-b51c2513a641?w=600&auto=format&fit=crop&q=80',
    mealType: 'dinner',
  },
  {
    id: 'meal_oatmeal_berries',
    name: 'Rolled Oats with Berries & Peanut Butter',
    category: 'Slow-Digesting Complex Carbs',
    portion: '60g oats + 1 tbsp peanut butter + blueberries',
    calories: 380,
    protein: 15,
    carbs: 54,
    fats: 14,
    imageUri: 'https://images.unsplash.com/photo-1517673132405-a56a62b18caf?w=600&auto=format&fit=crop&q=80',
    mealType: 'breakfast',
  },
  {
    id: 'meal_salmon_potatoes',
    name: 'Pan-Seared Salmon & Roasted Potatoes',
    category: 'Omega-3 Lean Hypertrophy',
    portion: '180g salmon fillet + 150g potatoes + asparagus',
    calories: 520,
    protein: 44,
    carbs: 34,
    fats: 21,
    imageUri: 'https://images.unsplash.com/photo-1467003909585-2f8a72700288?w=600&auto=format&fit=crop&q=80',
    mealType: 'dinner',
  },
  {
    id: 'meal_greek_yogurt',
    name: 'Greek Yogurt & Mixed Nuts',
    category: 'Casein Muscle Recovery',
    portion: '200g Greek yogurt 0% + 25g almonds & walnuts',
    calories: 275,
    protein: 25,
    carbs: 12,
    fats: 15,
    imageUri: 'https://images.unsplash.com/photo-1488477181946-6428a0291777?w=600&auto=format&fit=crop&q=80',
    mealType: 'snack',
  },
  {
    id: 'meal_dal_chawal',
    name: 'Yellow Tadka Dal & Steamed Rice with Ghee',
    category: 'Comfort Clean Nutrition',
    portion: '1 bowl dal + 1 cup rice + 1 tsp ghee',
    calories: 430,
    protein: 18,
    carbs: 68,
    fats: 10,
    imageUri: 'https://images.unsplash.com/photo-1546833999-b9f581a1996d?w=600&auto=format&fit=crop&q=80',
    mealType: 'lunch',
  },
];

/** A result from a list of foods: totals are the sum of the items, and each item is listed with its amount. */
function resultFromItems(name: string, items: MealItem[], extra: Partial<FoodAnalysisResult> = {}): FoodAnalysisResult {
  const totals = mealTotals(items);
  const grams = items.reduce((s, i) => s + i.grams, 0);
  return {
    name,
    portion: items.length === 1 ? items[0].amount : `${items.length} items (~${Math.round(grams)} g)`,
    ...totals,
    confidenceScore: 90,
    detectedItems: items.map(itemLabel),
    items,
    ...extra,
  };
}

const titleCase = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

function mealTitleFrom(query: string, items: MealItem[]): string {
  const clean = query.replace(/\s+/g, ' ').trim();
  if (clean.length <= 75) return titleCase(clean);
  if (items.length <= 3) return items.map(i => i.name).join(', ').slice(0, 100);
  return `${items.slice(0, 3).map(i => i.name).join(', ')} + ${items.length - 3} more`;
}

/**
 * Offline nutrition from the built-in Indian food table: reads typed meals in English, Hindi or
 * Bengali ("2 roti, dal ar macher jhol"). Returns null when no known food is in the text, rather
 * than guessing numbers.
 */
/** Every word was a known food, amount or filler, with no spelling guessed at. */
const isCompleteReading = (p: ParsedMeal) => p.items.length > 0 && !p.unmatched.length && !p.unknownWords.length && !p.guesses?.length;

export function analyzeFoodFromName(inputQuery: string): FoodAnalysisResult | null {
  const query = inputQuery.trim();
  const parsed = parseMeal(query);
  if (!parsed.items.length) return null;
  const complete = isCompleteReading(parsed);
  const notes: string[] = [];
  const missing = [...parsed.unmatched, ...parsed.unknownWords];
  if (missing.length) notes.push(`Not recognised: ${missing.slice(0, 4).join(', ')}. Check those amounts.`);
  if (parsed.guesses?.length) notes.push(`Read ${parsed.guesses.slice(0, 3).map(([a, b]) => `"${a}" as "${b}"`).join(', ')}. Change it if that's wrong.`);
  return resultFromItems(mealTitleFrom(query, parsed.items), parsed.items, {
    confidenceScore: complete ? 92 : 70,
    healthNote: notes.length ? notes.join(' ') : undefined,
  });
}

/** The photo was analysed and shows something other than food or drink. */
export class NotFoodError extends Error {
  constructor(public readonly seen: string) {
    super('not-food');
  }
}

/** Photo analysis needs the AI (signed in + online, or the user's own Gemini key). */
export class FoodScanUnavailableError extends Error {}

// ---------- AI, grounded on the food table ----------

/** Every food the app knows, as "key=name [usual serving]", so the AI picks foods and grams and the app supplies the nutrition. */
const FOOD_CATALOGUE = INDIAN_FOODS.map(f => `${f.id}=${f.name} [${f.serving.label}]`).join('\n');

/** The person's own foods for the AI, ahead of the table: their numbers are the ones to use. */
function myFoodsNote(): string {
  const own = customFoodEntries();
  if (!own.length) return '';
  return '\n\nTHE PERSON\'S OWN FOODS (use these keys whenever the food matches one, before the FOOD TABLE; one serving as given):\n' +
    own.map(f => `${f.id}=${f.name} [${f.serving.label}]`).join('\n');
}

const LANGUAGE_GUIDE =
  'The meal may be written in English, Hindi or Bengali, in Latin, Devanagari or Bengali script, or mixed (Hinglish/Banglish). ' +
  'Bengali: bhaat/ভাত=rice, ruti/রুটি=roti, luchi=puri, porota=paratha, dal/ডাল, maach/mach/মাছ=fish, jhol=thin curry, ' +
  'kalia/kosha=rich curry, dim/ডিম=egg, murgi=chicken, mangsho/মাংস=mutton, chingri=prawn, ilish=hilsa, torkari=vegetable curry, ' +
  'bhaja=fried, posto=poppy-seed paste, doi=curd, mishti=sweet, muri=puffed rice, chire=flattened rice, ta/ti/khana/টা/টি=pieces, ' +
  'bati=bowl, ar/আর/o=and, diye=with. Hindi: chawal=rice, sabzi=vegetable curry, anda=egg, machli=fish, gosht=mutton, dahi=curd, ' +
  'doodh=milk, katori=small bowl, aur/और=and, ek/do/teen=1/2/3, aadha=half, dedh=1.5.';

const ITEM_RULES =
  'List every food and drink separately (rice, each curry, each bread, sides, sweets, drinks, and added ghee/butter/oil/sugar). ' +
  'For each item give "key": the matching key from the FOOD TABLE below when one fits (same dish and cooking style), otherwise null; ' +
  '"name": a short name; "amount": the amount in words (e.g. "2 rotis", "1 katori"); "grams": the edible weight in grams ' +
  '(ml for drinks); and your own estimate of "calories", "protein", "carbs", "fats" for that amount. ' +
  'Cooked dishes in the table already include normal home cooking oil; add separate oil only when the food is clearly extra oily. ' +
  'Typical Indian amounts: 1 roti 40 g, 1 luchi/puri 22 g, 1 paratha 60-120 g, 1 katori 150 g, 1 bowl 200 g, 1 plate of rice 250 g, ' +
  '1 piece of fish with gravy 120 g, 1 egg 50 g, 1 glass 250 ml, 1 cup tea 120 ml. Numbers only, no ranges.';

const RESULT_SHAPE =
  'Reply with JSON {"isFood": true, "name": "<short meal name>", "items": [{"key": <key or null>, "name": "...", "amount": "...", ' +
  '"grams": <number>, "calories": <number>, "protein": <number>, "carbs": <number>, "fats": <number>}], ' +
  '"confidence": <0-100, how sure you are of the foods and amounts>, "healthNote": "<one short sentence for someone training>"}.';

const RESPONSE_SCHEMA = {
  type: 'OBJECT',
  properties: {
    isFood: { type: 'BOOLEAN' },
    seen: { type: 'STRING' },
    name: { type: 'STRING' },
    items: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          key: { type: 'STRING', nullable: true },
          name: { type: 'STRING' },
          amount: { type: 'STRING' },
          grams: { type: 'NUMBER' },
          calories: { type: 'NUMBER' },
          protein: { type: 'NUMBER' },
          carbs: { type: 'NUMBER' },
          fats: { type: 'NUMBER' },
        },
        required: ['name', 'grams', 'calories', 'protein', 'carbs', 'fats'],
        propertyOrdering: ['key', 'name', 'amount', 'grams', 'calories', 'protein', 'carbs', 'fats'],
      },
    },
    confidence: { type: 'NUMBER' },
    healthNote: { type: 'STRING' },
    receipt: { type: 'BOOLEAN' },
    skipped: { type: 'ARRAY', items: { type: 'STRING' } },
  },
  // The food list is required and written before the extras, so a model cannot stop after naming
  // the bill (an empty list is the answer for something that is not food).
  required: ['isFood', 'items'],
  propertyOrdering: ['isFood', 'seen', 'receipt', 'name', 'items', 'skipped', 'confidence', 'healthNote'],
};

const num = (v: unknown) => Math.max(0, Number(v) || 0);
const round1 = (v: number) => Math.round(v * 10) / 10;

const amountLabel = (amount: string, grams: number) => {
  const hasGramOrMl = /\d\s*(?:g|kg|ml|l)\b|\bg\b|\bml\b/i.test(amount);
  return /\d/.test(amount) && !hasGramOrMl ? `${amount} (${Math.round(grams)} g)` : amount;
};

const words = (text: string) => text.toLowerCase().split(/[^a-z\u0900-\u0dff]+/).filter(w => w.length > 2);

/**
 * The table food the AI picked, when it is believable. A key whose calories for these grams are far
 * from the AI's own estimate, and whose name shares no word with the item, was most likely picked
 * by mistake (a dish the table lacks matched to a look-alike); then the AI's own numbers are used.
 */
function trustedEntry(raw: Record<string, unknown>, name: string, grams: number) {
  const entry = foodById(typeof raw.key === 'string' ? raw.key : null);
  if (!entry) return undefined;
  const aiKcal = num(raw.calories);
  const tableKcal = nutritionFor(entry, grams).calories;
  if (!aiKcal || !tableKcal) return entry;
  const ratio = tableKcal / aiKcal;
  if (ratio <= 1.7 && ratio >= 0.6) return entry;
  const known = new Set(words([entry.id.replace(/_/g, ' '), entry.name, ...entry.aliases].join(' ')));
  return words(name).some(w => known.has(w)) ? entry : undefined;
}

/**
 * Grams for a counted food ("2 kalakand", "3 rotis"): the table's weight per piece times the count,
 * so a photo, a bill and typed text give the same calories for the same pieces. The AI's grams are
 * kept when it saw clearly bigger or smaller pieces, or when the amount is a bowl, plate or weight.
 */
function pieceGrams(entry: { units?: Partial<Record<string, number>> }, amount: string, aiGrams: number): number {
  const per = entry.units?.piece;
  const m = /^\s*(\d+(?:\.\d+)?)\b/.exec(amount);
  if (!per || !m) return aiGrams;
  if (/\b(?:g|gm|gms|grams?|kg|ml|l|litres?|liters?|katori|bowls?|plates?|cups?|glass(?:es)?|tbsp|tsp|scoops?|slices?|handfuls?|packets?|half|full)\b/i.test(amount)) return aiGrams;
  const count = Number(m[1]);
  const table = count * per;
  if (!(count > 0) || count > 50) return aiGrams;
  return aiGrams >= table * 0.5 && aiGrams <= table * 2 ? table : aiGrams;
}

/**
 * Turns the AI's item list into meal items. Items matched to the food table take their nutrition
 * from the table for the AI's grams (so the same food always counts the same); others keep the
 * AI's own numbers, with calories checked against the macros.
 */
export function itemsFromAi(rawItems: unknown): MealItem[] {
  if (!Array.isArray(rawItems)) return [];
  const out: MealItem[] = [];
  for (const raw of rawItems as Record<string, unknown>[]) {
    const grams = Math.min(3000, num(raw?.grams));
    const name = String(raw?.name || '').trim();
    if (!name || !(grams > 0)) continue;
    const amount = String(raw.amount || '').trim() || `${Math.round(grams)} g`;
    const entry = trustedEntry(raw, name, grams);
    if (entry) {
      const g = pieceGrams(entry, amount, grams);
      out.push({ foodId: entry.id, name, amount: amountLabel(amount, g), grams: Math.round(g), ...nutritionFor(entry, g) });
      continue;
    }
    const label = amountLabel(amount, grams);
    const protein = round1(num(raw.protein));
    const carbs = round1(num(raw.carbs));
    const fats = round1(num(raw.fats));
    const fromMacros = protein * 4 + carbs * 4 + fats * 9;
    let calories = num(raw.calories);
    // Calories that disagree with the macros by more than 25% are replaced by the macro total.
    if (!calories || (fromMacros > 0 && Math.abs(calories - fromMacros) / fromMacros > 0.25)) calories = fromMacros;
    out.push({ name, amount: label, grams: Math.round(grams), calories: Math.round(calories), protein, carbs, fats });
  }
  return out;
}

type AiCall = { model: string; thinking: 'off' | 'low'; timeoutMs: number; provider?: 'groq' };
// Photos get a little thinking on the primary model for counting pieces; fallback models answer
// straight away. Every model in the shared list is kept so a 503/404/timeout on one never blocks
// working models behind it, but the whole scan has a time limit so nobody waits minutes.
const GEMINI_PHOTO_MODELS: AiCall[] = GEMINI_SMART_MODELS.map((model, i) => ({
  model,
  thinking: i === 0 ? 'low' : 'off',
  timeoutMs: i === 0 ? 25000 : 16000,
}));
/**
 * A photo model outside Google (Groq, through our proxy), asked after the first two Gemini models
 * so a Gemini outage does not stop scans. Its free plan allows only a few photos a minute, so it
 * comes after them rather than first.
 */
export const GROQ_PHOTO_MODEL = 'qwen/qwen3.8-27b';
const PHOTO_MODELS: AiCall[] = [
  ...GEMINI_PHOTO_MODELS.slice(0, 2),
  { model: GROQ_PHOTO_MODEL, thinking: 'low', timeoutMs: 15000, provider: 'groq' },
  ...GEMINI_PHOTO_MODELS.slice(2),
];
const TEXT_MODELS: AiCall[] = GEMINI_FAST_MODELS.map(model => ({ model, thinking: 'off', timeoutMs: 10000 }));
/** Longest a whole scan may take, across every model tried. */
const PHOTO_BUDGET_MS = 40000;
const TEXT_BUDGET_MS = 18000;
/** When a model is this slow, the next one is asked as well and the first good answer is used. */
const PHOTO_HEDGE_MS = 7000;
const TEXT_HEDGE_MS = 4000;

/** Why the AI could not answer, for a message the person can act on. */
export type AiFailure = 'signin' | 'busy' | 'timeout' | 'unavailable' | 'unreadable';
let lastFailure: AiFailure = 'unavailable';
const failureFrom = (status: number): AiFailure =>
  // 401 comes from our proxy (sign-in); 403 would be Google refusing the app's key, not the person.
  status === 401 ? 'signin' : status === 429 ? 'busy' : status === 0 ? 'timeout' : 'unavailable';

/** The JSON object in a model reply, also when it is wrapped in ```json fences or extra text. */
export function extractJson(raw: string): unknown {
  const text = raw.replace(/```(?:json)?/gi, '').trim();
  try {
    return JSON.parse(text);
  } catch {
    const a = text.indexOf('{');
    const b = text.lastIndexOf('}');
    if (a >= 0 && b > a) return JSON.parse(text.slice(a, b + 1));
    throw new Error('no JSON in reply');
  }
}

export function aiFailureMessage(kind: AiFailure = lastFailure): string {
  switch (kind) {
    case 'signin':
      return 'Your sign-in has expired. Sign out and sign in again, then scan.';
    case 'busy':
      return 'Too many scans in a minute. Wait a moment and try again.';
    case 'timeout':
      return 'The scan took too long. Check your internet and try again.';
    case 'unreadable':
      return "Couldn't make out the food. Try a clearer, closer photo, or type what you ate.";
    default:
      return "The food scanner is not answering right now. Try again in a minute, or type what you ate.";
  }
}

type AiAnswer = { parsed: Record<string, any>; items: MealItem[] };
type Attempt = { answer: AiAnswer } | { failure: AiFailure };

const pause = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

const TABLE_HEADER = '\n\nFOOD TABLE (key=name [usual serving]):\n';

/**
 * The Groq request for the same question: OpenAI-style messages, and without the long food table
 * (it alone would use most of the free plan's tokens a minute). Names are matched to the table here.
 */
export function groqPhotoRequest(parts: Record<string, unknown>[], model: string): Record<string, unknown> {
  const content = parts.map(part => {
    if (typeof part.text === 'string') {
      const [head, rest] = part.text.split(TABLE_HEADER);
      const text = rest === undefined
        ? head
        : `${head}\nThere is no food table here: give "key": null unless the food is one of the person's own foods below.${rest.slice(FOOD_CATALOGUE.length)}`;
      return { type: 'text', text };
    }
    const data = part.inlineData as { mimeType: string; data: string };
    return { type: 'image_url', image_url: { url: `data:${data.mimeType};base64,${data.data}` } };
  });
  return { model, messages: [{ role: 'user', content }], temperature: 0.1, max_tokens: 2000, reasoning_effort: 'low', response_format: { type: 'json_object' } };
}

/** Table keys for items a model named without one ("Paneer Butter Masala" → its table entry), when the name is clear. */
export function withTableKeys(rawItems: unknown): unknown {
  if (!Array.isArray(rawItems)) return rawItems;
  return rawItems.map((raw: Record<string, unknown>) => {
    if (!raw || typeof raw !== 'object' || (typeof raw.key === 'string' && foodById(raw.key))) return raw;
    const found = parseMeal(String(raw.name || '')).items.filter(i => i.foodId);
    return found.length === 1 ? { ...raw, key: found[0].foodId } : raw;
  });
}

async function askGroq(parts: Record<string, unknown>[], call: AiCall, deadline: number): Promise<Attempt> {
  if (!isAiProxyAvailable()) return { failure: 'unavailable' };
  const wait = Math.max(1000, Math.min(call.timeoutMs, deadline - Date.now()));
  const response = await Promise.race([
    groqChatViaProxy(groqPhotoRequest(parts, call.model)),
    pause(wait).then(() => ({ ok: false, status: 0, data: null })),
  ]).catch(() => ({ ok: false, status: 503, data: null }));
  if (!response.ok) {
    console.warn(`Food AI: ${call.model} answered ${response.status || 'nothing (timed out)'}`);
    // Its own per-minute limit says nothing about scanning in general, so it is not reported as "too many scans".
    return { failure: response.status === 401 ? 'signin' : response.status === 0 ? 'timeout' : 'unavailable' };
  }
  try {
    const parsed = extractJson(String(response.data?.choices?.[0]?.message?.content || '')) as Record<string, any>;
    if (parsed?.isFood === false) throw new NotFoodError(String(parsed.seen || 'something else'));
    const items = itemsFromAi(withTableKeys(parsed?.items));
    return items.length ? { answer: { parsed, items } } : { failure: 'unreadable' };
  } catch (err) {
    if (err instanceof NotFoodError) throw err;
    console.warn(`Food AI: ${call.model} reply could not be read`);
    return { failure: 'unavailable' };
  }
}

/** One model, asked once (again without the settings it rejects, and once more when Google is overloaded). */
async function askOneModel(parts: Record<string, unknown>[], call: AiCall, apiKey: string | null, deadline: number): Promise<Attempt> {
  if (call.provider === 'groq') return askGroq(parts, call, deadline);
  const request = (thinking: Record<string, unknown> | undefined, mode: 'schema+think' | 'schema' | 'plain') => {
    const generationConfig: Record<string, unknown> = { responseMimeType: 'application/json', temperature: 0.1 };
    if (mode !== 'plain') generationConfig.responseSchema = RESPONSE_SCHEMA;
    if (mode === 'schema+think' && thinking) generationConfig.thinkingConfig = thinking;
    // Never wait past the scan's time limit.
    const wait = Math.max(1000, Math.min(call.timeoutMs, deadline - Date.now()));
    return geminiGenerateContent(call.model, { contents: [{ parts }], generationConfig }, apiKey || undefined, wait);
  };
  try {
    // A model that does not understand the thinking setting answers 400; ask again without it.
    const thinking = thinkingConfigFor(call.model, call.thinking);
    let response = await request(thinking, thinking ? 'schema+think' : 'schema');
    if (!response.ok && response.status === 400 && thinking) response = await request(thinking, 'schema');
    if (!response.ok && response.status === 400) response = await request(thinking, 'plain');
    // 503 means Google is briefly overloaded: one quick retry often gets through.
    if (!response.ok && response.status === 503 && deadline - Date.now() > 6000) {
      await pause(1200);
      response = await request(thinking, thinking ? 'schema+think' : 'schema');
    }
    if (!response.ok) {
      console.warn(`Food AI: ${call.model} answered ${response.status || 'nothing (timed out)'}`);
      return { failure: failureFrom(response.status) };
    }
    const partsOut = (response.data?.candidates?.[0]?.content?.parts || []) as { thought?: boolean; text?: string }[];
    const rawText = (
      partsOut.filter(p => typeof p?.text === 'string' && !p.thought).map(p => p.text).join('') ||
      partsOut.map(p => p.text || '').join('')
    ).trim();
    if (!rawText) return { failure: 'unavailable' };
    const parsed = extractJson(rawText) as Record<string, any>;
    if (parsed?.isFood === false) throw new NotFoodError(String(parsed.seen || 'something else'));
    const items = itemsFromAi(parsed?.items);
    return items.length ? { answer: { parsed, items } } : { failure: 'unreadable' };
  } catch (err) {
    if (err instanceof NotFoodError) throw err;
    console.warn(`Food AI: ${call.model} reply could not be read`);
    return { failure: 'unavailable' };
  }
}

/** Which failure to explain when no model answered: the most useful one to act on. */
const worstFailure = (seen: Set<AiFailure>): AiFailure =>
  (['signin', 'unreadable', 'busy', 'timeout', 'unavailable'] as AiFailure[]).find(f => seen.has(f)) ?? 'unavailable';

/**
 * Asks the models in order, without waiting on a slow one: when a model has not answered after
 * `hedgeMs` (or has failed), the next is asked too, and the first good answer is used. So an
 * overloaded or slow model costs a few seconds instead of its whole timeout. Throws NotFoodError
 * when a model says the image or text is not food; null when nothing answered in time.
 */
function askFoodAi(parts: Record<string, unknown>[], calls: AiCall[], apiKey: string | null, budgetMs: number, hedgeMs: number): Promise<AiAnswer | null> {
  const deadline = Date.now() + budgetMs;
  const seen = new Set<AiFailure>();
  return new Promise((resolve, reject) => {
    let next = 0;
    let running = 0;
    let done = false;
    let hedge: ReturnType<typeof setTimeout> | undefined;
    const finish = (answer: AiAnswer | null, err?: unknown) => {
      if (done) return;
      done = true;
      clearTimeout(hedge);
      clearTimeout(limit);
      lastFailure = worstFailure(seen);
      if (err) reject(err);
      else resolve(answer);
    };
    const limit = setTimeout(() => {
      seen.add('timeout');
      finish(null);
    }, budgetMs);
    const launch = () => {
      clearTimeout(hedge);
      if (done) return;
      if (next >= calls.length || deadline - Date.now() < 2500) {
        if (!running) {
          if (next < calls.length) seen.add('timeout');
          finish(null);
        }
        return;
      }
      const call = calls[next++];
      running++;
      askOneModel(parts, call, apiKey, deadline).then(
        result => {
          running--;
          if ('answer' in result) return finish(result.answer);
          seen.add(result.failure);
          // Signed out: other models will not help.
          if (result.failure === 'signin') return finish(null);
          launch();
        },
        err => {
          running--;
          finish(null, err);
        },
      );
      hedge = setTimeout(launch, hedgeMs);
    };
    launch();
  });
}

const confidenceOf = (parsed: { confidence?: unknown }, fallback = 75) => {
  const raw = Number(parsed?.confidence);
  if (!Number.isFinite(raw) || raw <= 0) return fallback;
  const pct = raw <= 1 ? raw * 100 : raw;
  return Math.min(100, Math.max(0, Math.round(pct)));
};

const FOOD_PHOTO_PROMPT =
  'You are an expert Indian sports nutritionist. Look at this image a user chose to log what they ate. It is either a photo ' +
  'of food or drink, or a food bill: a restaurant, cafe, sweet-shop or bakery receipt, or a Swiggy/Zomato/delivery order ' +
  'screenshot (printed or handwritten, any language, possibly crumpled, angled or partly cut off).\n' +
  'People, pets, objects, scenery, empty plates, non-edible items, and documents or screens that list no food or drink are ' +
  'NOT food; for those reply {"isFood": false, "seen": "<what the image shows, 2-5 words>", "items": []}.\n' +
  'If it is a FOOD BILL: set "receipt": true and put every food and drink line in "items" as eaten (with grams and nutrition, ' +
  'like a photo). Read each line\'s item name and its ' +
  'quantity (Qty column, "2 x", "x2"), and portion words (half/full plate, regular/medium/large, 6 pcs, 250 ml, 500 g). The ' +
  'quantity multiplies the portion: "Butter Naan 2" is 2 naans, "Chicken Biryani (Full) 1" is one full plate. Use restaurant ' +
  'servings, which are bigger than home ones: full plate biryani about 450 g and half about 250 g, a restaurant curry or dal ' +
  'portion about 250 g, fried rice or noodles full plate about 350 g, a naan or kulcha about 90 g, a roll about 200 g, a cup of ' +
  'tea or coffee about 150 ml, a bottle of soft drink as printed (else 300 ml). Restaurant curries are richer than home ' +
  'cooking: pick the matching rich dish from the table (butter chicken, paneer butter masala, dal makhani) rather than a plain ' +
  'home curry. Do NOT log taxes, GST, service, delivery, packing or platform charges, tips, discounts, totals, cutlery, carry ' +
  'bags, or non-food items, nor raw groceries bought for cooking later (rice or atta bags, oil, raw vegetables, spices, ' +
  'household goods); put the names of food-like lines you left out in "skipped". Fix obvious misprints and short forms on the ' +
  'bill ("chkn", "bttr nan", "veg frd rice", "pnr tikka"). If a line is unreadable, leave it out rather than guess. Name the ' +
  'meal after the shop or main dish.\n' +
  'If it is a FOOD PHOTO: identify every item, including each bowl of a thali, the rice, breads, curries, fried sides, salad, chutney, ' +
  'sweets and drinks. Know Bengali and North/South Indian dishes by sight (e.g. macher jhol, shorshe ilish, kosha mangsho, ' +
  'aloo posto, shukto, luchi, cholar dal, mughlai paratha, chole, rajma, dal makhani, paneer dishes, dosa, idli) and Indian ' +
  'sweets (kalakand, milk cake, sandesh, rosogolla, rajbhog, chomchom, pantua, langcha, rasmalai, kheer kadam, mishti doi, ' +
  'barfi, kaju katli, peda, ladoo, jalebi, imarti, soan papdi, gulab jamun, malpua, rabri). A box or plate of mixed sweets is ' +
  'food: name each kind and count the pieces. ' +
  'Count pieces exactly (rotis, luchis, fish or chicken pieces, eggs, sweets). Judge amounts from the plate and bowl sizes: a ' +
  'dinner plate is about 26 cm across, a steel katori holds about 150 ml, a bowl about 250 ml; judge how full each one is.\n' +
  ITEM_RULES + '\n' + RESULT_SHAPE + '\n\nFOOD TABLE (key=name [usual serving]):\n' + FOOD_CATALOGUE;

/**
 * Reads calories and macros from a food photo with Gemini Vision. Throws NotFoodError when the
 * photo is not food, and FoodScanUnavailableError when the AI can't be reached; it never invents
 * numbers for a photo it could not read.
 */
export async function analyzeFoodFromImage(imageUri: string, base64Data: string): Promise<FoodAnalysisResult> {
  const apiKey = await getActiveGeminiApiKey();
  if (!apiKey && !isAiProxyAvailable()) {
    throw new FoodScanUnavailableError('Sign in to scan food photos.');
  }
  const cleanBase64 = base64Data.replace(/^data:image\/\w+;base64,/, '');
  const answer = await askFoodAi(
    [{ text: FOOD_PHOTO_PROMPT + myFoodsNote() }, { inlineData: { mimeType: 'image/jpeg', data: cleanBase64 } }],
    PHOTO_MODELS,
    apiKey,
    PHOTO_BUDGET_MS,
    PHOTO_HEDGE_MS,
  );
  if (!answer) throw new FoodScanUnavailableError(aiFailureMessage());
  const { parsed, items } = answer;
  return resultFromItems(String(parsed.name || items[0].name), items, {
    confidenceScore: confidenceOf(parsed, 70),
    imageUri,
    healthNote: parsed.receipt ? receiptNote(parsed.skipped) : parsed.healthNote ? String(parsed.healthNote) : undefined,
  });
}

/** What a bill reading left out, and a reminder that the whole order was counted. */
export function receiptNote(skipped: unknown): string {
  const left = Array.isArray(skipped) ? skipped.map(x => String(x).trim()).filter(Boolean) : [];
  const parts = ['Read from a bill: the whole order is counted. If you shared it, lower the amounts below.'];
  if (left.length) parts.push(`Not counted: ${left.slice(0, 5).join(', ')}${left.length > 5 ? '…' : ''}.`);
  return parts.join(' ');
}

/** Nutrition for one of the built-in sample meals (no AI call needed). */
export function analyzePresetMeal(preset: PresetFoodMeal): FoodAnalysisResult {
  return {
    name: preset.name,
    portion: preset.portion,
    calories: preset.calories,
    protein: preset.protein,
    carbs: preset.carbs,
    fats: preset.fats,
    confidenceScore: 100,
    detectedItems: [preset.category, preset.name],
    imageUri: preset.imageUri,
    healthNote: `${preset.category} · good for ${preset.mealType}.`,
  };
}

const FOOD_TEXT_PROMPT =
  'You are an expert Indian sports nutritionist. The user typed what they ate in natural casual text (possibly with typos, shorthand like "chikn", "pnr", "ruti", or many items in one message). ' +
  'If the text does not describe food or drink (objects, people, random words), reply {"isFood": false, "seen": "<what it is, 2-5 words>", "items": []}.\n' +
  LANGUAGE_GUIDE + '\n' +
  'Use the amounts and units the user stated (pieces, katori, plate, thali, small/large/mini, grams, ml); when none is given use the usual serving. ' +
  'Respect weight vs volume carefully: e.g. "sattu 50gm with water" or "oats 50g with water" means 50 g of the dry powder/oats mixed in water (use sattu_powder / oats, NOT 50 ml of diluted drink). ' +
  'For thalis or combos (e.g. "chikn thali large"), scale portions appropriately for the size (small ~0.7x, large ~1.3x). List every food and drink item separately.\n' +
  ITEM_RULES + '\n' + RESULT_SHAPE + '\n\nFOOD TABLE (key=name [usual serving]):\n' + FOOD_CATALOGUE;

/**
 * Nutrition for typed food in English, Hindi or Bengali. When every food is in the built-in table
 * the answer comes from the table at once (offline, and the same text always gives the same
 * numbers). Otherwise the AI reads it, grounded on the table; without the AI the table's partial
 * reading is used. Throws NotFoodError for text that isn't food, and FoodScanUnavailableError when
 * nothing could be read.
 */
export async function analyzeFoodFromText(inputQuery: string): Promise<FoodAnalysisResult> {
  const query = inputQuery.trim().slice(0, 1000);
  const local = parseMeal(query);
  if (isCompleteReading(local)) return analyzeFoodFromName(query)!;

  const apiKey = await getActiveGeminiApiKey();
  if (query && (apiKey || isAiProxyAvailable())) {
    // A hint only: the quick reading can be wrong where a word was unknown or guessed at.
    const guessed = local.guesses?.length
      ? ` It guessed these spellings, which may be wrong: ${local.guesses.map(([a, b]) => `"${a}" as "${b}"`).join(', ')}.`
      : '';
    const known = local.items.length
      ? `\n\nThe app's quick reading: ${local.items.map(i => `${i.foodId}: ${i.amount}`).join('; ')}.${guessed} Use it as a hint: keep what fits the text, replace anything that does not (a dish name it did not know may have been mistaken for another food), and add what is missing.`
      : '';
    const answer = await askFoodAi([{ text: `${FOOD_TEXT_PROMPT}${myFoodsNote()}${known}\n\nThe user typed: ${JSON.stringify(query)}` }], TEXT_MODELS, apiKey, TEXT_BUDGET_MS, TEXT_HEDGE_MS);
    if (answer) {
      const { parsed, items } = answer;
      return resultFromItems(String(parsed.name || mealTitleFrom(query, items)), items, {
        confidenceScore: confidenceOf(parsed),
        healthNote: parsed.healthNote ? String(parsed.healthNote) : undefined,
      });
    }
  }
  const partial = analyzeFoodFromName(query);
  if (partial) return partial;
  // The AI was asked but could not answer: say so, rather than blaming the food name.
  if (query && (apiKey || isAiProxyAvailable()) && lastFailure !== 'unreadable') {
    throw new FoodScanUnavailableError(aiFailureMessage());
  }
  throw new FoodScanUnavailableError(
    "Couldn't recognise that as food. Try names like \"2 roti, dal and curd\", \"bhaat, dal, macher jhol\" or \"200 g chicken with rice\"."
  );
}

const FOOD_CORRECTION_PROMPT =
  'You are an expert Indian sports nutritionist. An earlier estimate of a meal is given as JSON (its items, with table keys), ' +
  'followed by a correction the user typed (a different dish, different amounts, or items to add or remove). Apply the ' +
  'correction: keep every item the user did not mention exactly as it is, change only what they did.\n' +
  LANGUAGE_GUIDE + '\n' + ITEM_RULES + '\n' + RESULT_SHAPE + '\n\nFOOD TABLE (key=name [usual serving]):\n' + FOOD_CATALOGUE;

/**
 * Re-works an existing estimate from a typed correction ("it was 3 rotis, no rice, add a bowl of dal",
 * "ruti 3 te, bhaat noy"). Uses the AI when available; without it the correction is read as a fresh
 * description of the meal. The photo (imageUri) of the original estimate is kept.
 */
export async function refineFoodAnalysis(current: FoodAnalysisResult, correction: string): Promise<FoodAnalysisResult> {
  const note = correction.trim().slice(0, 500);
  if (!note) return current;
  const apiKey = await getActiveGeminiApiKey();
  if (apiKey || isAiProxyAvailable()) {
    const estimate = {
      name: current.name,
      items: current.items?.length
        ? current.items.map(i => ({ key: i.foodId ?? null, name: i.name, amount: i.amount, grams: i.grams }))
        : current.detectedItems,
      calories: Math.round(current.calories),
    };
    const answer = await askFoodAi(
      [{ text: `${FOOD_CORRECTION_PROMPT}${myFoodsNote()}\n\nEarlier estimate: ${JSON.stringify(estimate)}\n\nThe user's correction: ${JSON.stringify(note)}` }],
      TEXT_MODELS,
      apiKey,
      TEXT_BUDGET_MS,
      TEXT_HEDGE_MS,
    );
    if (answer) {
      const { parsed, items } = answer;
      return resultFromItems(String(parsed.name || current.name), items, {
        confidenceScore: confidenceOf(parsed, current.confidenceScore),
        imageUri: current.imageUri,
        healthNote: parsed.healthNote ? String(parsed.healthNote) : current.healthNote,
      });
    }
  }
  const local = analyzeFoodFromName(note);
  if (local) return { ...local, imageUri: current.imageUri };
  throw new FoodScanUnavailableError(
    "Couldn't apply that right now. Check your internet, or change the numbers yourself below."
  );
}
