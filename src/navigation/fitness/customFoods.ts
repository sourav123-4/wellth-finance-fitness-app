import { useEffect, useMemo } from 'react';
import type { CustomFood } from '../../types/fitness';
import { registerCustomFoods } from '../../data/customFoods';
import type { SyncedKey } from './helpers';

export type CustomFoodInput = Omit<CustomFood, 'id' | 'createdAt' | 'deletedAt'> & { id?: string };

/** Saving and deleting the person's own foods. Deleted ones stay as markers so backups agree. */
export function createCustomFoodActions({ customFoods, setCustomFoods, persist }: {
  customFoods: CustomFood[];
  setCustomFoods: (next: CustomFood[]) => void;
  persist: (name: SyncedKey, value: unknown) => unknown;
}) {
  const store = (next: CustomFood[]) => {
    setCustomFoods(next);
    persist('FOODS', next);
  };
  const saveCustomFood = (input: CustomFoodInput): CustomFood => {
    const existing = input.id ? customFoods.find(f => f.id === input.id) : undefined;
    const clean = (v: number) => Math.max(0, Math.round((Number(v) || 0) * 10) / 10);
    const saved: CustomFood = {
      id: existing?.id || `my_${Date.now().toString(36)}`,
      createdAt: existing?.createdAt || new Date().toISOString(),
      name: input.name.trim().slice(0, 60) || 'My food',
      aliases: (input.aliases || []).map(a => a.trim().toLowerCase()).filter(Boolean).slice(0, 8),
      servingLabel: input.servingLabel.trim().slice(0, 40) || '1 serving',
      servingGrams: Math.min(3000, Math.max(1, Math.round(Number(input.servingGrams) || 100))),
      calories: Math.round(clean(input.calories)),
      protein: clean(input.protein),
      carbs: clean(input.carbs),
      fats: clean(input.fats),
    };
    store(existing ? customFoods.map(f => (f.id === saved.id ? saved : f)) : [saved, ...customFoods]);
    return saved;
  };
  const deleteCustomFood = (id: string) => {
    store(customFoods.map(f => (f.id === id ? { ...f, deletedAt: new Date().toISOString() } : f)));
  };
  return { saveCustomFood, deleteCustomFood };
}

/** The saved foods shown to the person (deleted ones left out), newest first, and handed to the meal reader. */
export function useVisibleCustomFoods(customFoods: CustomFood[]) {
  const visible = useMemo(() => customFoods.filter(f => !f.deletedAt), [customFoods]);
  useEffect(() => registerCustomFoods(visible), [visible]);
  return visible;
}
