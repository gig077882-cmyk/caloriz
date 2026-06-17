// Слой базы данных (SQLite). Всё хранится на телефоне, офлайн.
// Три таблицы из плана: products (справочник), diary (дневник), user (профиль/цели).
import * as SQLite from 'expo-sqlite';

// Одно соединение на всё приложение
let db: SQLite.SQLiteDatabase | null = null;

export type Meal = 'breakfast' | 'second_breakfast' | 'lunch' | 'snack' | 'dinner' | 'second_dinner';
export type Gender = 'male' | 'female';
export type GoalType = 'lose' | 'maintain' | 'gain';
// Уровень активности (множитель к базовому обмену)
export type Activity = 'low' | 'light' | 'medium' | 'high';

export interface Product {
  id: number;
  name: string;
  calories: number; // на 100 г
  protein: number;
  fat: number;
  carbs: number;
  fiber: number;
  barcode: string | null;
}

export interface DiaryEntry {
  id: number;
  date: string; // 'YYYY-MM-DD'
  meal: Meal;
  name: string; // название еды (копируем, чтобы не зависеть от справочника)
  grams: number;
  calories: number; // посчитано для этой порции
  protein: number;
  fat: number;
  carbs: number;
  fiber: number;
}

// Итог по дню (сумма всех записей)
export interface DayTotals {
  calories: number;
  protein: number;
  fat: number;
  carbs: number;
  fiber: number;
}

// Профиль пользователя + цели
export interface UserProfile {
  name: string;
  gender: Gender;
  age: number;
  weight: number;
  height: number;
  activity: Activity;
  goal_type: GoalType;
  goal_calories: number;
  goal_protein: number;
  goal_fat: number;
  goal_carbs: number;
  goal_fiber: number;
  onboarded: number; // 0/1 — пройден ли онбординг
}

// Открыть БД и создать таблицы при первом запуске
export async function initDatabase(): Promise<void> {
  if (db) return;
  db = await SQLite.openDatabaseAsync('caloriz.db');

  await db.execAsync(`
    PRAGMA journal_mode = WAL;

    CREATE TABLE IF NOT EXISTS products (
      id       INTEGER PRIMARY KEY AUTOINCREMENT,
      name     TEXT    NOT NULL,
      calories REAL    NOT NULL,
      protein  REAL    NOT NULL DEFAULT 0,
      fat      REAL    NOT NULL DEFAULT 0,
      carbs    REAL    NOT NULL DEFAULT 0,
      fiber    REAL    NOT NULL DEFAULT 0,
      barcode  TEXT
    );

    CREATE TABLE IF NOT EXISTS diary (
      id       INTEGER PRIMARY KEY AUTOINCREMENT,
      date     TEXT    NOT NULL,
      meal     TEXT    NOT NULL,
      name     TEXT    NOT NULL,
      grams    REAL    NOT NULL,
      calories REAL    NOT NULL,
      protein  REAL    NOT NULL DEFAULT 0,
      fat      REAL    NOT NULL DEFAULT 0,
      carbs    REAL    NOT NULL DEFAULT 0,
      fiber    REAL    NOT NULL DEFAULT 0
    );

    CREATE INDEX IF NOT EXISTS idx_diary_date ON diary(date);

    CREATE TABLE IF NOT EXISTS user (
      id            INTEGER PRIMARY KEY CHECK (id = 1),
      name          TEXT,
      gender        TEXT,
      age           INTEGER,
      weight        REAL,
      height        REAL,
      activity      TEXT,
      goal_type     TEXT,
      goal_calories REAL    NOT NULL DEFAULT 2000,
      goal_protein  REAL    NOT NULL DEFAULT 100,
      goal_fat      REAL    NOT NULL DEFAULT 70,
      goal_carbs    REAL    NOT NULL DEFAULT 250,
      goal_fiber    REAL    NOT NULL DEFAULT 25,
      onboarded     INTEGER NOT NULL DEFAULT 0
    );
  `);

  // Миграции: если БД создана старой версией приложения — добавляем недостающие колонки
  await ensureColumn('products', 'fiber', 'REAL NOT NULL DEFAULT 0');
  await ensureColumn('diary', 'fiber', 'REAL NOT NULL DEFAULT 0');
  await ensureColumn('user', 'gender', 'TEXT');
  await ensureColumn('user', 'age', 'INTEGER');
  await ensureColumn('user', 'weight', 'REAL');
  await ensureColumn('user', 'height', 'REAL');
  await ensureColumn('user', 'activity', 'TEXT');
  await ensureColumn('user', 'goal_type', 'TEXT');
  await ensureColumn('user', 'goal_fiber', 'REAL NOT NULL DEFAULT 25');
  await ensureColumn('user', 'onboarded', 'INTEGER NOT NULL DEFAULT 0');

  // Гарантируем одну строку профиля (id = 1)
  await db.runAsync(`INSERT OR IGNORE INTO user (id) VALUES (1)`);
}

// Добавить колонку, если её ещё нет (SQLite не умеет ADD COLUMN IF NOT EXISTS)
async function ensureColumn(table: string, column: string, ddl: string): Promise<void> {
  const d = requireDb();
  const cols = await d.getAllAsync<{ name: string }>(`PRAGMA table_info(${table})`);
  if (!cols.some((c) => c.name === column)) {
    await d.execAsync(`ALTER TABLE ${table} ADD COLUMN ${column} ${ddl}`);
  }
}

function requireDb(): SQLite.SQLiteDatabase {
  if (!db) throw new Error('БД не инициализирована — вызови initDatabase() сначала');
  return db;
}

// Доступ к тому же соединению для слоя каталога (ATTACH большой базы продуктов).
export function getDb(): SQLite.SQLiteDatabase {
  return requireDb();
}

// --- Дневник ---

// Добавить запись в дневник. Калории/БЖУ считаются от граммов (значения в продукте — на 100 г).
export async function addDiaryEntry(params: {
  date: string;
  meal: Meal;
  name: string;
  grams: number;
  per100: { calories: number; protein: number; fat: number; carbs: number; fiber?: number };
}): Promise<void> {
  const d = requireDb();
  const k = params.grams / 100;
  const fib = params.per100.fiber ?? 0;
  await d.runAsync(
    `INSERT INTO diary (date, meal, name, grams, calories, protein, fat, carbs, fiber)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    params.date,
    params.meal,
    params.name,
    params.grams,
    Math.round(params.per100.calories * k),
    +(params.per100.protein * k).toFixed(1),
    +(params.per100.fat * k).toFixed(1),
    +(params.per100.carbs * k).toFixed(1),
    +(fib * k).toFixed(1)
  );
}

// Добавить запись с уже посчитанными значениями (для чат-ассистента / парсера).
export async function addComputedEntry(params: {
  date: string;
  meal: Meal;
  name: string;
  grams: number;
  calories: number;
  protein: number;
  fat: number;
  carbs: number;
  fiber?: number;
}): Promise<void> {
  const d = requireDb();
  await d.runAsync(
    `INSERT INTO diary (date, meal, name, grams, calories, protein, fat, carbs, fiber)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    params.date,
    params.meal,
    params.name,
    Math.round(params.grams),
    Math.round(params.calories),
    +params.protein.toFixed(1),
    +params.fat.toFixed(1),
    +params.carbs.toFixed(1),
    +(params.fiber ?? 0).toFixed(1)
  );
}

// Все записи за день
export async function getDiaryForDate(date: string): Promise<DiaryEntry[]> {
  const d = requireDb();
  return d.getAllAsync<DiaryEntry>(
    `SELECT * FROM diary WHERE date = ? ORDER BY id ASC`,
    date
  );
}

// Итог по дню (сумма)
export async function getDayTotals(date: string): Promise<DayTotals> {
  const d = requireDb();
  const row = await d.getFirstAsync<DayTotals>(
    `SELECT
       COALESCE(SUM(calories), 0) AS calories,
       COALESCE(SUM(protein),  0) AS protein,
       COALESCE(SUM(fat),      0) AS fat,
       COALESCE(SUM(carbs),    0) AS carbs,
       COALESCE(SUM(fiber),    0) AS fiber
     FROM diary WHERE date = ?`,
    date
  );
  return row ?? { calories: 0, protein: 0, fat: 0, carbs: 0, fiber: 0 };
}

export async function deleteDiaryEntry(id: number): Promise<void> {
  await requireDb().runAsync(`DELETE FROM diary WHERE id = ?`, id);
}

// Сумма калорий по дням (для истории и графика). Возвращает последние `limit` дней с записями.
export interface DaySummary {
  date: string;
  calories: number;
  protein: number;
  fat: number;
  carbs: number;
  fiber: number;
}

export async function getDaySummaries(limit: number): Promise<DaySummary[]> {
  const d = requireDb();
  return d.getAllAsync<DaySummary>(
    `SELECT date,
            ROUND(SUM(calories)) AS calories,
            ROUND(SUM(protein),1) AS protein,
            ROUND(SUM(fat),1)     AS fat,
            ROUND(SUM(carbs),1)   AS carbs,
            ROUND(SUM(fiber),1)   AS fiber
     FROM diary
     GROUP BY date
     ORDER BY date DESC
     LIMIT ?`,
    limit
  );
}

// --- Профиль / цели ---

export async function getUser(): Promise<UserProfile> {
  const d = requireDb();
  const row = await d.getFirstAsync<UserProfile>(
    `SELECT name, gender, age, weight, height, activity, goal_type,
            goal_calories, goal_protein, goal_fat, goal_carbs, goal_fiber, onboarded
     FROM user WHERE id = 1`
  );
  return (
    row ?? {
      name: '',
      gender: 'female',
      age: 25,
      weight: 60,
      height: 165,
      activity: 'light',
      goal_type: 'maintain',
      goal_calories: 2000,
      goal_protein: 100,
      goal_fat: 70,
      goal_carbs: 250,
      goal_fiber: 25,
      onboarded: 0,
    }
  );
}

export async function isOnboarded(): Promise<boolean> {
  const u = await getUser();
  return u.onboarded === 1;
}

// Сохранить профиль после онбординга (или при редактировании)
export async function saveProfile(p: Omit<UserProfile, 'onboarded'>): Promise<void> {
  const d = requireDb();
  await d.runAsync(
    `UPDATE user SET
       name = ?, gender = ?, age = ?, weight = ?, height = ?, activity = ?,
       goal_type = ?, goal_calories = ?, goal_protein = ?, goal_fat = ?, goal_carbs = ?, goal_fiber = ?,
       onboarded = 1
     WHERE id = 1`,
    p.name,
    p.gender,
    p.age,
    p.weight,
    p.height,
    p.activity,
    p.goal_type,
    p.goal_calories,
    p.goal_protein,
    p.goal_fat,
    p.goal_carbs,
    p.goal_fiber
  );
}

// Полный сброс (выход из «аккаунта»): чистим профиль и дневник
export async function resetAll(): Promise<void> {
  const d = requireDb();
  await d.execAsync(`DELETE FROM diary;`);
  await d.runAsync(
    `UPDATE user SET name = NULL, gender = NULL, age = NULL, weight = NULL,
       height = NULL, activity = NULL, goal_type = NULL, onboarded = 0 WHERE id = 1`
  );
}
