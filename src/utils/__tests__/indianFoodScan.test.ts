import { parseMeal } from '../mealParser';
import { GEMINI_FAST_MODELS, GEMINI_SMART_MODELS, thinkingConfigFor } from '../../config/aiModels';

jest.mock('../../services/geminiAiService', () => ({ getActiveGeminiApiKey: async () => null }));
jest.mock('../../services/aiProxy', () => ({ geminiGenerateContent: jest.fn(), groqChatViaProxy: jest.fn(), isAiProxyAvailable: () => true }));

// eslint-disable-next-line @typescript-eslint/no-require-imports
const { analyzeFoodFromText, analyzeFoodFromImage } = require('../../services/nutritionAiService');
// eslint-disable-next-line @typescript-eslint/no-require-imports
const aiProxy = require('../../services/aiProxy');

const ids = (text: string) => {
  const p = parseMeal(text);
  return { foods: p.items.map(i => i.foodId), left: [...p.unmatched, ...p.unknownWords] };
};

const reply = (items: object[]) => ({
  ok: true,
  status: 200,
  data: { candidates: [{ content: { parts: [{ text: JSON.stringify({ isFood: true, name: 'Meal', confidence: 80, items }) }] } }] },
});

beforeEach(() => {
  aiProxy.geminiGenerateContent.mockReset();
  aiProxy.groqChatViaProxy.mockReset();
  aiProxy.groqChatViaProxy.mockResolvedValue({ ok: false, status: 503, data: null });
  jest.spyOn(console, 'warn').mockImplementation(() => {});
});

describe('Bengali and Hindi sweets and dishes are known without the AI', () => {
  it.each([
    ['2 kalakand', ['kalakand']],
    ['কালাকাঁদ ২টা', ['kalakand']],
    ['कलाकंद', ['kalakand']],
    ['milk cake 1 piece', ['kalakand']],
    ['rajbhog ar 2 ta sandesh', ['rajbhog', 'sandesh']],
    ['kheer kadam, lyangcha', ['kheer_kadam', 'gulab_jamun']],
    ['1 katori rabri', ['rabri']],
    ['2 malpua', ['malpua']],
    ['soan papdi', ['soan_papdi']],
    ['mihidana', ['mihidana']],
    ['chhanar jilipi 2', ['chhena_jalebi']],
    ['1 mughlai paratha', ['mughlai_paratha']],
    ['chicken rezala and 2 roti', ['rezala', 'roti']],
    ['malai kofta, naan', ['malai_kofta', 'naan']],
    ['dahi bhalla', ['dahi_vada']],
    ['2 mishti', ['mithai']],
    ['mishti doi', ['mishti_doi']],
    ['sweet potato', ['sweet_potato']],
    ['papdi chaat', ['bhel_puri']],
  ])('%s', (text, foods) => {
    expect(ids(text)).toEqual({ foods, left: [] });
  });

  it('answers typed sweets at once, with no AI call', async () => {
    const r = await analyzeFoodFromText('2 kalakand');
    expect(r.calories).toBe(288);
    expect(aiProxy.geminiGenerateContent).not.toHaveBeenCalled();
  });
});

describe('AI models', () => {
  it('no longer asks for the shut-down gemini-2.5-flash', () => {
    expect(GEMINI_SMART_MODELS).not.toContain('gemini-2.5-flash');
    expect(GEMINI_FAST_MODELS).not.toContain('gemini-2.5-flash');
  });

  it('gives each model the thinking setting it understands', () => {
    expect(thinkingConfigFor('gemini-2.5-flash-lite', 'off')).toEqual({ thinkingBudget: 0 });
    expect(thinkingConfigFor('gemini-3.5-flash-lite', 'off')).toEqual({ thinkingLevel: 'minimal' });
    expect(thinkingConfigFor('gemini-3.6-flash', 'low')).toEqual({ thinkingLevel: 'low' });
    expect(thinkingConfigFor('gemini-flash-latest', 'off')).toBeUndefined();
  });

  it('tries the next model when one is over its limit', async () => {
    aiProxy.geminiGenerateContent
      .mockResolvedValueOnce({ ok: false, status: 429, data: null })
      .mockResolvedValueOnce(reply([{ key: null, name: 'Kaju roll', amount: '2 pcs', grams: 60, calories: 270, protein: 6, carbs: 33, fats: 13 }]));
    const r = await analyzeFoodFromText('2 kaju roll');
    expect(r.calories).toBe(270);
    expect(aiProxy.geminiGenerateContent).toHaveBeenCalledTimes(2);
  });

  it('says the AI is not answering (not "not food") when every model fails', async () => {
    aiProxy.geminiGenerateContent.mockResolvedValue({ ok: false, status: 503, data: null });
    await expect(analyzeFoodFromText('zorbo pudding')).rejects.toThrow(/not answering/);
  });

  it('never waits past the scan time limit', async () => {
    let now = 1_000_000;
    const spy = jest.spyOn(Date, 'now').mockImplementation(() => now);
    // Every call "takes" the full time it was allowed.
    aiProxy.geminiGenerateContent.mockImplementation(async (_m: string, _b: unknown, _k: unknown, wait: number) => {
      now += wait;
      return { ok: false, status: 0, data: null };
    });
    await expect(analyzeFoodFromImage('file:///x.jpg', 'abc')).rejects.toThrow(/too long/);
    expect(now - 1_000_000).toBeLessThanOrEqual(40000);
    spy.mockRestore();
  });

  it('asks the next model when the first is slow, and uses the first good answer', async () => {
    jest.useFakeTimers();
    try {
      // The first model hangs until its own time limit; the second answers at once.
      aiProxy.geminiGenerateContent
        .mockImplementationOnce((_m: string, _b: unknown, _k: unknown, wait: number) => new Promise(r => setTimeout(() => r({ ok: false, status: 0, data: null }), wait)))
        .mockResolvedValueOnce(reply([{ key: 'naan', name: 'Butter naan', amount: '2 naan', grams: 180, calories: 520, protein: 16, carbs: 90, fats: 11 }]));
      const scan = analyzeFoodFromImage('file:///x.jpg', 'abc');
      await jest.advanceTimersByTimeAsync(7500);
      const r = await scan;
      expect(r.items[0]).toMatchObject({ foodId: 'naan', grams: 180 });
      expect(aiProxy.geminiGenerateContent).toHaveBeenCalledTimes(2);
    } finally {
      jest.useRealTimers();
    }
  });

  it('retries a model once when Google is overloaded (503)', async () => {
    aiProxy.geminiGenerateContent
      .mockResolvedValueOnce({ ok: false, status: 503, data: null })
      .mockResolvedValueOnce(reply([{ key: 'roti', name: 'Roti', amount: '2 rotis', grams: 80, calories: 210, protein: 7, carbs: 38, fats: 4 }]));
    const r = await analyzeFoodFromText('zorbo 2 roti');
    expect(aiProxy.geminiGenerateContent.mock.calls[1][0]).toBe(aiProxy.geminiGenerateContent.mock.calls[0][0]);
    expect(r.items[0].foodId).toBe('roti');
  });

  it('reads a food bill: counts the order and says what was left out', async () => {
    aiProxy.geminiGenerateContent.mockResolvedValueOnce({
      ok: true,
      status: 200,
      data: { candidates: [{ content: { parts: [{ text: JSON.stringify({
        isFood: true, receipt: true, name: 'Spice Garden', skipped: ['Packing charge'],
        items: [
          { key: 'chicken_biryani', name: 'Chicken biryani (full)', amount: '1 full plate', grams: 450, calories: 760, protein: 36, carbs: 90, fats: 29 },
          { key: 'naan', name: 'Butter naan', amount: '2 naan', grams: 180, calories: 540, protein: 16, carbs: 90, fats: 12 },
        ],
      }) }] } }] },
    });
    const r = await analyzeFoodFromImage('file:///bill.jpg', 'abc');
    expect(r.items.map((i: { grams: number }) => i.grams)).toEqual([450, 180]);
    expect(r.calories).toBe(765 + 522);
    expect(r.healthNote).toMatch(/whole order is counted.*Not counted: Packing charge/);
  });

  it('asks the photo model with its own thinking setting first', async () => {
    aiProxy.geminiGenerateContent.mockResolvedValueOnce(reply([{ key: 'kalakand', name: 'Kalakand', amount: '3 pieces', grams: 120, calories: 0, protein: 0, carbs: 0, fats: 0 }]));
    const r = await analyzeFoodFromImage('file:///x.jpg', 'abc');
    const [model, body] = aiProxy.geminiGenerateContent.mock.calls[0];
    expect(model).toBe(GEMINI_SMART_MODELS[0]);
    expect(body.generationConfig.thinkingConfig).toEqual(thinkingConfigFor(model, 'low'));
    expect(r.calories).toBe(432);
  });
});

describe('photo backup outside Google', () => {
  const groqReply = (obj: object) => ({ ok: true, status: 200, data: { choices: [{ message: { content: JSON.stringify(obj) } }] } });

  it('reads the photo with Groq when Gemini is overloaded, matching names to the food table', async () => {
    aiProxy.geminiGenerateContent.mockResolvedValue({ ok: false, status: 503, data: null });
    aiProxy.groqChatViaProxy.mockResolvedValue(groqReply({
      isFood: true, name: 'Dinner', confidence: 70,
      items: [{ key: null, name: 'Butter naan', amount: '2 naan', grams: 180, calories: 520, protein: 16, carbs: 90, fats: 11 }],
    }));
    const res = await analyzeFoodFromImage('file:///x.jpg', 'abc');
    expect(res.items[0].foodId).toBe('butter_naan');
    const body = aiProxy.groqChatViaProxy.mock.calls[0][0];
    expect(body.model).toBe('qwen/qwen3.8-27b');
    // The photo is sent, the long food table is not.
    expect(body.messages[0].content[1].image_url.url).toBe('data:image/jpeg;base64,abc');
    expect(body.messages[0].content[0].text).not.toMatch(/FOOD TABLE \(key/);
    expect(body.messages[0].content[0].text.length).toBeLessThan(9000);
  });

  it('is not reported as "too many scans" when only Groq is rate limited', async () => {
    aiProxy.geminiGenerateContent.mockResolvedValue({ ok: false, status: 503, data: null });
    aiProxy.groqChatViaProxy.mockResolvedValue({ ok: false, status: 429, data: null });
    await expect(analyzeFoodFromImage('file:///x.jpg', 'abc')).rejects.toThrow(/not answering/);
  });

  it('keeps going when the Groq call itself throws', async () => {
    aiProxy.groqChatViaProxy.mockRejectedValue(new Error('network'));
    aiProxy.geminiGenerateContent
      .mockResolvedValueOnce({ ok: false, status: 404, data: null })
      .mockResolvedValueOnce({ ok: false, status: 404, data: null })
      .mockResolvedValueOnce(reply([{ key: 'roti', name: 'Roti', amount: '2 rotis', grams: 80, calories: 210, protein: 7, carbs: 38, fats: 4 }]));
    const res = await analyzeFoodFromImage('file:///x.jpg', 'abc');
    expect(res.items[0].foodId).toBe('roti');
  });
});
