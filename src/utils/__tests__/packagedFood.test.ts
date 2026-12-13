import { BarcodeNotFoundError, lookupBarcode, resultFromProduct } from '../../services/packagedFood';

describe('packaged food from a barcode', () => {
  it('uses one serving when the pack gives it', () => {
    const r = resultFromProduct('3017620422003', {
      product_name: 'Nutella', brands: 'Ferrero, Nutella', quantity: '350 g', serving_size: '15 g', serving_quantity: 15,
      nutriments: { 'energy-kcal_100g': 539, proteins_100g: 6.3, carbohydrates_100g: 57.5, fat_100g: 30.9 },
    })!;
    expect(r.name).toBe('Ferrero Nutella');
    expect(r.items![0]).toMatchObject({ amount: '1 serving (15 g)', grams: 15, calories: 81, protein: 0.9, fats: 4.6 });
    expect(r.healthNote).toContain('Pack: 350 g.');
  });

  it('falls back to 100 g, and fixes calories that disagree with the macros', () => {
    const r = resultFromProduct('8901725181222', {
      product_name: 'Yippee noodles',
      nutriments: { 'energy-kcal_100g': 110, proteins_100g: 8.86, carbohydrates_100g: 62.43, fat_100g: 19.71 },
    })!;
    expect(r.items![0].grams).toBe(100);
    expect(r.calories).toBe(Math.round(8.86 * 4 + 62.43 * 4 + 19.71 * 9));
  });

  it('reads kJ-only labels and returns nothing without nutrition', () => {
    expect(resultFromProduct('1', { product_name: 'Juice', nutriments: { energy_100g: 200 } })!.calories).toBe(48);
    expect(resultFromProduct('1', { product_name: 'Mystery', nutriments: {} })).toBeNull();
  });

  it('says "not found" for an unknown barcode', async () => {
    globalThis.fetch = jest.fn(async () => ({ ok: true, status: 200, json: async () => ({ status: 0 }) })) as any;
    await expect(lookupBarcode('8901719110146')).rejects.toBeInstanceOf(BarcodeNotFoundError);
  });
});
