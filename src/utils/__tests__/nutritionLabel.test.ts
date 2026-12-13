jest.mock('../../services/geminiAiService', () => ({ getActiveGeminiApiKey: async () => null }));
jest.mock('../../services/aiProxy', () => ({ geminiGenerateContent: jest.fn(), groqChatViaProxy: jest.fn(), isAiProxyAvailable: () => true }));
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { labelFromReply, readNutritionLabel, LabelUnreadableError } = require('../../services/nutritionLabel');
// eslint-disable-next-line @typescript-eslint/no-require-imports
const aiProxy = require('../../services/aiProxy');

describe('reading a nutrition label', () => {
  it('uses the per-serving column when the serving is printed', () => {
    expect(labelFromReply({ readable: true, name: 'Marie Gold', servingLabel: '4 biscuits', servingGrams: 25, per100: { calories: 440, protein: 8, carbs: 76, fats: 11 }, perServing: { calories: 110, protein: 2, carbs: 19, fats: 2.8 } }))
      .toEqual({ name: 'Marie Gold', servingLabel: '4 biscuits', servingGrams: 25, calories: 110, protein: 2, carbs: 19, fats: 2.8 });
  });
  it('scales per 100 g to the serving, or keeps 100 g when no serving is printed', () => {
    expect(labelFromReply({ readable: true, servingGrams: 30, servingLabel: '1 pack', per100: { calories: 540, protein: 7, carbs: 52, fats: 34 } }))
      .toMatchObject({ servingGrams: 30, calories: 162, protein: 2.1, carbs: 15.6, fats: 10.2 });
    expect(labelFromReply({ readable: true, per100: { calories: 540, protein: 7, carbs: 52, fats: 34 } }))
      .toMatchObject({ servingLabel: '100 g', servingGrams: 100, calories: 540 });
  });
  it('fixes calories that do not match the macros, and refuses unreadable labels', () => {
    expect(labelFromReply({ readable: true, per100: { calories: 54, protein: 7, carbs: 52, fats: 34 } }).calories).toBe(542);
    expect(() => labelFromReply({ readable: false })).toThrow(LabelUnreadableError);
    expect(() => labelFromReply({ readable: true })).toThrow(LabelUnreadableError);
  });
  it('falls back to Groq when Gemini does not answer', async () => {
    aiProxy.geminiGenerateContent.mockResolvedValue({ ok: false, status: 503, data: null });
    aiProxy.groqChatViaProxy.mockResolvedValue({ ok: true, status: 200, data: { choices: [{ message: { content: JSON.stringify({ readable: true, name: 'Bar', servingLabel: '1 bar', servingGrams: 40, perServing: { calories: 160, protein: 10, carbs: 18, fats: 5.5 } }) } }] } });
    await expect(readNutritionLabel('abc')).resolves.toMatchObject({ name: 'Bar', calories: 160 });
    expect(aiProxy.geminiGenerateContent).toHaveBeenCalledTimes(2);
  });
});
