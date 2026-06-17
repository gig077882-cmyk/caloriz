// Демо-данные: пара записей в дневник за сегодня, чтобы экран был «живым» при первом запуске.
// Позже, когда сделаем справочник и ручной ввод, это можно убрать.
import { addDiaryEntry, getDiaryForDate, Meal } from './database';
import { todayISO } from '../utils/date';

export async function seedIfEmpty(): Promise<void> {
  const date = todayISO();
  const existing = await getDiaryForDate(date);
  if (existing.length > 0) return; // уже есть записи — не трогаем

  const demo: Array<{
    meal: Meal;
    name: string;
    grams: number;
    per100: { calories: number; protein: number; fat: number; carbs: number };
  }> = [
    {
      meal: 'breakfast',
      name: 'Овсяная каша на молоке',
      grams: 250,
      per100: { calories: 102, protein: 3.2, fat: 4.1, carbs: 14 },
    },
    {
      meal: 'breakfast',
      name: 'Кофе с молоком',
      grams: 200,
      per100: { calories: 30, protein: 1.5, fat: 1.2, carbs: 3.5 },
    },
    {
      meal: 'lunch',
      name: 'Борщ',
      grams: 300,
      per100: { calories: 49, protein: 1.8, fat: 2.6, carbs: 4.6 },
    },
  ];

  for (const item of demo) {
    await addDiaryEntry({ date, ...item });
  }
}
