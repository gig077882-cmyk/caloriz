// Расчёт суточной нормы калорий и БЖУ.
// Формула Mifflin-St Jeor (стандарт в фитнес-приложениях).
import { Activity, Gender, GoalType } from '../db/database';

// Множители активности к базовому обмену (BMR)
const ACTIVITY_FACTOR: Record<Activity, number> = {
  low: 1.2, // сидячий образ жизни
  light: 1.375, // лёгкая активность 1–3 раза/нед
  medium: 1.55, // тренировки 3–5 раз/нед
  high: 1.725, // интенсивно 6–7 раз/нед
};

// Поправка к норме под цель
const GOAL_FACTOR: Record<GoalType, number> = {
  lose: 0.85, // дефицит ~15%
  maintain: 1.0,
  gain: 1.1, // профицит ~10%
};

export interface CalcInput {
  gender: Gender;
  age: number;
  weight: number; // кг
  height: number; // см
  activity: Activity;
  goal_type: GoalType;
}

export interface CalcResult {
  goal_calories: number;
  goal_protein: number;
  goal_fat: number;
  goal_carbs: number;
  goal_fiber: number;
}

export function calcGoals(input: CalcInput): CalcResult {
  // Базовый обмен (BMR)
  const base = 10 * input.weight + 6.25 * input.height - 5 * input.age;
  const bmr = input.gender === 'male' ? base + 5 : base - 161;

  // Суточная норма с учётом активности и цели
  const calories = Math.round(bmr * ACTIVITY_FACTOR[input.activity] * GOAL_FACTOR[input.goal_type]);

  // Распределение БЖУ: белки 30%, жиры 30%, углеводы 40%
  // (1 г белка/углеводов = 4 ккал, 1 г жира = 9 ккал)
  const goal_protein = Math.round((calories * 0.3) / 4);
  const goal_fat = Math.round((calories * 0.3) / 9);
  const goal_carbs = Math.round((calories * 0.4) / 4);

  // Клетчатка: базовая норма 14 г на каждые 1000 ккал
  const goal_fiber = Math.round((calories / 1000) * 14);

  return { goal_calories: calories, goal_protein, goal_fat, goal_carbs, goal_fiber };
}

// Тексты для выбора (используются в онбординге и профиле)
export const GOAL_LABELS: Record<GoalType, { title: string; desc: string }> = {
  lose: { title: 'Похудеть', desc: 'Снизить вес с дефицитом калорий' },
  maintain: { title: 'Поддерживать', desc: 'Сохранить текущий вес' },
  gain: { title: 'Набрать', desc: 'Набрать массу с профицитом' },
};

export const ACTIVITY_LABELS: Record<Activity, { title: string; desc: string }> = {
  low: { title: 'Низкая', desc: 'Сидячий образ жизни' },
  light: { title: 'Лёгкая', desc: 'Спорт 1–3 раза в неделю' },
  medium: { title: 'Средняя', desc: 'Спорт 3–5 раз в неделю' },
  high: { title: 'Высокая', desc: 'Спорт 6–7 раз в неделю' },
};
