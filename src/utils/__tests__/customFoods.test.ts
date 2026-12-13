import { registerCustomFoods } from '../../data/customFoods';
import { foodById } from '../../data/indianFoods';
import { itemsFromAi } from '../../services/nutritionAiService';
import { parseMeal } from '../mealParser';

jest.mock('../../services/geminiAiService', () => ({ getActiveGeminiApiKey: async () => null }));
jest.mock('../../services/aiProxy', () => ({ geminiGenerateContent: jest.fn(), isAiProxyAvailable: () => false }));

const curry = { id: 'my_curry', name: "Maa's chicken curry", servingLabel: '1 bowl', servingGrams: 250, calories: 320, protein: 28, carbs: 8, fats: 19, createdAt: '2026-12-13' };
const bar = { id: 'my_bar', name: 'Chicken curry', aliases: ['office curry'], servingLabel: '1 box', servingGrams: 200, calories: 300, protein: 20, carbs: 10, fats: 20, createdAt: '2026-12-13' };

afterEach(() => registerCustomFoods([]));

describe('my own foods', () => {
  it('reads a saved food by its name, with its own calories per serving', () => {
    registerCustomFoods([curry]);
    const { items, unknownWords, guesses } = parseMeal("maa's chicken curry");
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({ foodId: 'my_curry', grams: 250, calories: 320 });
    expect(unknownWords).toEqual([]);
    expect(guesses).toBeUndefined(); // "maa" is not "corrected" into another food
  });

  it('scales by servings: "2 bowl" is two of my servings, "half" is half', () => {
    registerCustomFoods([curry]);
    expect(parseMeal("2 bowl maa's chicken curry").items[0].calories).toBe(640);
    expect(parseMeal("half maa's chicken curry").items[0].calories).toBe(160);
  });

  it('wins over the built-in food with the same name, and is used with other foods', () => {
    const before = parseMeal('chicken curry').items[0];
    expect(before.foodId).toBe('chicken_curry');
    registerCustomFoods([bar]);
    const { items } = parseMeal('chicken curry and 2 roti');
    expect(items.map(i => i.foodId)).toEqual(['my_bar', 'roti']);
    expect(items[0].calories).toBe(300);
    expect(parseMeal('office curry').items[0].foodId).toBe('my_bar');
  });

  it('goes away when deleted, and the AI can pick it by key', () => {
    registerCustomFoods([curry]);
    expect(foodById('my_curry')?.name).toBe("Maa's chicken curry");
    const [item] = itemsFromAi([{ key: 'my_curry', name: "Maa's chicken curry", amount: '1 bowl', grams: 250, calories: 330, protein: 28, carbs: 8, fats: 19 }]);
    expect(item).toMatchObject({ foodId: 'my_curry', calories: 320 });
    registerCustomFoods([{ ...curry, deletedAt: '2026-12-14' }]);
    expect(foodById('my_curry')).toBeUndefined();
    expect(parseMeal("maa's chicken curry").items[0]?.foodId).not.toBe('my_curry');
  });
});
