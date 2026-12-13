import { GEMINI_SMART_MODELS } from '../config/aiModels';
import { geminiGenerateContent, groqChatViaProxy, isAiProxyAvailable } from './aiProxy';
import { getActiveGeminiApiKey } from './geminiAiService';
import { extractJson, GROQ_PHOTO_MODEL } from './nutritionAiService';

/** Numbers for one serving, read from a packet's nutrition label, to check and save as "my food". */
export type LabelReading = {
  name: string;
  servingLabel: string;
  servingGrams: number;
  calories: number;
  protein: number;
  carbs: number;
  fats: number;
};

export class LabelUnreadableError extends Error {
  constructor() {
    super('The label could not be read');
    this.name = 'LabelUnreadableError';
  }
}

const PROMPT =
  'This is a photo of a packaged food\'s nutrition label (Nutrition Information / Nutritional Facts), possibly with the ' +
  'pack front. Read it exactly; do not estimate. Labels in India list values "per 100 g" and often "per serving" too. ' +
  'Reply JSON {"readable": true|false, "name": "<product name if visible, else empty>", "servingLabel": "<serving as printed, ' +
  'e.g. 1 biscuit, 2 pieces, 1 bar, 30 g>", "servingGrams": <grams (or ml) in one serving, 0 if not printed>, "per100": ' +
  '{"calories": n, "protein": n, "carbs": n, "fats": n} or null, "perServing": {"calories": n, "protein": n, "carbs": n, "fats": n} ' +
  'or null}. Energy in kJ only: divide by 4.184 for kcal. Carbs is total carbohydrate; fats is total fat. If the label is not ' +
  'readable or not a nutrition label, reply {"readable": false}.';

const SCHEMA = {
  type: 'OBJECT',
  properties: {
    readable: { type: 'BOOLEAN' },
    name: { type: 'STRING' },
    servingLabel: { type: 'STRING' },
    servingGrams: { type: 'NUMBER' },
    per100: { type: 'OBJECT', nullable: true, properties: { calories: { type: 'NUMBER' }, protein: { type: 'NUMBER' }, carbs: { type: 'NUMBER' }, fats: { type: 'NUMBER' } } },
    perServing: { type: 'OBJECT', nullable: true, properties: { calories: { type: 'NUMBER' }, protein: { type: 'NUMBER' }, carbs: { type: 'NUMBER' }, fats: { type: 'NUMBER' } } },
  },
  required: ['readable'],
};

type Macros = { calories: number; protein: number; carbs: number; fats: number };
const n = (v: unknown) => (Number.isFinite(Number(v)) && Number(v) > 0 ? Number(v) : 0);
const r1 = (v: number) => Math.round(v * 10) / 10;
const macrosOf = (raw: unknown): Macros | null => {
  if (!raw || typeof raw !== 'object') return null;
  const m = raw as Record<string, unknown>;
  const out = { calories: n(m.calories), protein: n(m.protein), carbs: n(m.carbs), fats: n(m.fats) };
  return out.calories || out.protein || out.carbs || out.fats ? out : null;
};

/**
 * One serving from what the model read. Per-serving numbers are used as printed; otherwise per
 * 100 g is scaled to the serving (or kept as "100 g" when no serving is printed). Calories that
 * disagree with the macros by over 25% are replaced by the macro total, as for barcodes.
 */
export function labelFromReply(parsed: Record<string, unknown>): LabelReading {
  if (!parsed || parsed.readable === false) throw new LabelUnreadableError();
  const grams = n(parsed.servingGrams);
  const perServing = macrosOf(parsed.perServing);
  const per100 = macrosOf(parsed.per100);
  let m: Macros;
  let servingGrams = grams;
  let servingLabel = String(parsed.servingLabel || '').trim();
  if (perServing && grams) m = perServing;
  else if (per100 && grams) m = { calories: (per100.calories * grams) / 100, protein: (per100.protein * grams) / 100, carbs: (per100.carbs * grams) / 100, fats: (per100.fats * grams) / 100 };
  else if (per100) {
    m = per100;
    servingGrams = 100;
    servingLabel = '100 g';
  } else if (perServing) {
    m = perServing;
    servingGrams = grams || 100;
  } else throw new LabelUnreadableError();
  const fromMacros = m.protein * 4 + m.carbs * 4 + m.fats * 9;
  const calories = fromMacros > 0 && Math.abs(m.calories - fromMacros) / fromMacros > 0.25 ? fromMacros : m.calories;
  if (!(calories > 0)) throw new LabelUnreadableError();
  return {
    name: String(parsed.name || '').trim().slice(0, 60),
    servingLabel: servingLabel || `${Math.round(servingGrams)} g`,
    servingGrams: Math.round(servingGrams),
    calories: Math.round(calories),
    protein: r1(m.protein),
    carbs: r1(m.carbs),
    fats: r1(m.fats),
  };
}

/** Reads a label photo (JPEG, base64). Throws LabelUnreadableError, or an Error when no AI answered. */
export async function readNutritionLabel(base64: string): Promise<LabelReading> {
  const apiKey = await getActiveGeminiApiKey();
  const viaProxy = isAiProxyAvailable();
  if (!apiKey && !viaProxy) throw new Error('Sign in to read labels.');
  const parts = [{ text: PROMPT }, { inlineData: { mimeType: 'image/jpeg', data: base64 } }];
  let unreadable = false;
  // The fast model first: a label is printed text, not a plate to judge.
  for (const model of [GEMINI_SMART_MODELS[1], GEMINI_SMART_MODELS[0]].filter(Boolean)) {
    const res = await geminiGenerateContent(model, {
      contents: [{ parts }],
      generationConfig: { responseMimeType: 'application/json', responseSchema: SCHEMA, temperature: 0 },
    }, apiKey || undefined, 20000);
    if (!res.ok) continue;
    try {
      const text = (res.data?.candidates?.[0]?.content?.parts || []).map((p: { text?: string }) => p.text || '').join('');
      return labelFromReply(extractJson(text) as Record<string, unknown>);
    } catch (e) {
      if (e instanceof LabelUnreadableError) unreadable = true;
    }
  }
  if (viaProxy) {
    const res = await groqChatViaProxy({
      model: GROQ_PHOTO_MODEL, temperature: 0, max_tokens: 800, reasoning_effort: 'low', response_format: { type: 'json_object' },
      messages: [{ role: 'user', content: [{ type: 'text', text: PROMPT }, { type: 'image_url', image_url: { url: `data:image/jpeg;base64,${base64}` } }] }],
    }).catch(() => null);
    if (res?.ok) {
      try {
        return labelFromReply(extractJson(String(res.data?.choices?.[0]?.message?.content || '')) as Record<string, unknown>);
      } catch (e) {
        if (e instanceof LabelUnreadableError) unreadable = true;
      }
    }
  }
  if (unreadable) throw new LabelUnreadableError();
  throw new Error('No AI answered');
}
