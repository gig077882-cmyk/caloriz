// Слой доступа к большой скачиваемой базе продуктов (каталогу).
//
// Каталог — отдельный read-only файл caloriz-foods.sqlite, который качается по
// требованию в document-директорию и подключается к основному соединению через
// ATTACH ... AS cat. Пока каталог не скачан/не подключён, все функции работают
// по встроенному массиву FOODS (89 позиций) — приложение остаётся офлайн как сейчас.
import { File, Paths } from 'expo-file-system';
import { getDb } from './database';
import { FOODS, FoodItem } from '../data/foods';
import {
  CATALOG_FILENAME,
  CATALOG_URL,
  CATALOG_VERSION,
} from './catalogConfig';

// --- Типы ---

export interface CatalogProduct {
  id: number;
  name: string;
  per100: { calories: number; protein: number; fat: number; carbs: number; fiber: number };
  piece?: number;
  barcode?: string | null;
  source: string; // 'usda' | 'off' | 'seed'
}

export interface RecipeBreakdown {
  name: string;
  per100: { calories: number; protein: number; fat: number; carbs: number; fiber: number };
  items: { name: string; grams: number }[];
  pieceG?: number;
}

export type CatalogState = 'absent' | 'downloading' | 'ready' | 'error';

// --- Внутреннее состояние ---

let state: CatalogState = 'absent';
let attached = false; // подключён ли cat.* к соединению

export function getCatalogState(): CatalogState {
  return state;
}

export function isCatalogReady(): boolean {
  return attached && state === 'ready';
}

// Сводка по подключённому каталогу (для экрана докачки). null, если не подключён.
export async function getCatalogInfo(): Promise<{ version: number; products: number } | null> {
  if (!isCatalogReady()) return null;
  try {
    const row = await getDb().getFirstAsync<{ n: number }>(
      'SELECT COUNT(*) AS n FROM cat.products'
    );
    return { version: CATALOG_VERSION, products: row?.n ?? 0 };
  } catch {
    return null;
  }
}

// ё → е, нижний регистр — единая нормализация (как в foodParser/AddFoodModal)
function norm(s: string): string {
  return s.toLowerCase().replace(/ё/g, 'е').trim();
}

// Файл каталога в document-директории
function catalogFile(): File {
  return new File(Paths.document, CATALOG_FILENAME);
}

// ATTACH требует абсолютный путь файла без схемы file://
function fsPath(uri: string): string {
  return uri.replace(/^file:\/\//, '');
}

// --- Установка / подключение ---

export async function isCatalogInstalled(): Promise<boolean> {
  try {
    return catalogFile().exists;
  } catch {
    return false;
  }
}

// Подключить каталог к основному соединению. Best-effort: при любой ошибке
// остаёмся на FOODS-фолбэке. Проверяем версию через PRAGMA cat.user_version.
export async function attachCatalog(): Promise<boolean> {
  if (attached) return true;
  const file = catalogFile();
  if (!file.exists) {
    state = 'absent';
    return false;
  }
  try {
    const db = getDb();
    const path = fsPath(file.uri).replace(/'/g, "''");
    await db.execAsync(`ATTACH DATABASE '${path}' AS cat`);

    const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA cat.user_version');
    if (!row || row.user_version !== CATALOG_VERSION) {
      // Версия каталога не совпадает — отключаем, считаем что его нет.
      await db.execAsync('DETACH DATABASE cat').catch(() => {});
      state = 'absent';
      return false;
    }

    attached = true;
    state = 'ready';
    return true;
  } catch {
    state = 'error';
    return false;
  }
}

// Скачать каталог: в кеш → проверить → переместить в document → подключить.
export async function downloadCatalog(opts?: {
  onProgress?: (received: number, total: number) => void;
}): Promise<void> {
  state = 'downloading';
  try {
    const tmp = new File(Paths.cache, CATALOG_FILENAME + '.part');
    if (tmp.exists) tmp.delete();

    // Прогресс (если доступен) — через legacy resumable; иначе обычная докачка.
    let downloadedUri: string;
    if (opts?.onProgress) {
      downloadedUri = await downloadWithProgress(CATALOG_URL, tmp, opts.onProgress);
    } else {
      const out = await File.downloadFileAsync(CATALOG_URL, tmp);
      downloadedUri = out.uri;
    }

    const downloaded = new File(downloadedUri);
    if (!downloaded.exists || (downloaded.size ?? 0) < 1024) {
      throw new Error('Скачанный файл каталога пуст или повреждён');
    }

    // Переносим на постоянное место (перезаписывая старую версию, если была).
    const dest = catalogFile();
    if (dest.exists) {
      await detachCatalog();
      dest.delete();
    }
    downloaded.move(dest);

    const ok = await attachCatalog();
    if (!ok) throw new Error('Не удалось подключить скачанный каталог');
  } catch (e) {
    state = (await isCatalogInstalled()) ? 'ready' : 'error';
    throw e;
  }
}

// Докачка с прогрессом через legacy API (createDownloadResumable удалён в SDK 55 —
// изолировано здесь). При недоступности — обычная докачка без прогресса.
async function downloadWithProgress(
  url: string,
  dest: File,
  onProgress: (received: number, total: number) => void
): Promise<string> {
  try {
    const legacy = await import('expo-file-system/legacy');
    const resumable = legacy.createDownloadResumable(url, dest.uri, {}, (p) => {
      onProgress(p.totalBytesWritten, p.totalBytesExpectedToWrite);
    });
    const res = await resumable.downloadAsync();
    if (!res?.uri) throw new Error('Докачка не вернула uri');
    return res.uri;
  } catch {
    const out = await File.downloadFileAsync(url, dest);
    return out.uri;
  }
}

async function detachCatalog(): Promise<void> {
  if (!attached) return;
  try {
    await getDb().execAsync('DETACH DATABASE cat');
  } catch {
    /* уже отключён */
  }
  attached = false;
}

// Удалить каталог (отключить + стереть файл). Приложение вернётся на FOODS.
export async function removeCatalog(): Promise<void> {
  await detachCatalog();
  const file = catalogFile();
  if (file.exists) file.delete();
  state = 'absent';
}

// --- Поиск по продуктам ---

// FOODS → CatalogProduct (для фолбэка без каталога)
function fromFood(f: FoodItem, idx: number): CatalogProduct {
  return {
    id: -1 - idx, // отрицательные id, чтобы не путать с каталогом
    name: f.name,
    per100: { ...f.per100, fiber: 0 },
    piece: f.piece,
    barcode: null,
    source: 'seed',
  };
}

// Префиксный FTS-запрос: каждый токен → term* (AND между токенами).
function ftsQuery(query: string): string {
  return norm(query)
    .split(/[^a-zа-я0-9]+/i)
    .filter(Boolean)
    .map((t) => `"${t}"*`)
    .join(' ');
}

interface ProductRow {
  id: number;
  name: string;
  calories: number;
  protein: number;
  fat: number;
  carbs: number;
  fiber: number;
  piece_g: number | null;
  barcode: string | null;
  source: string;
}

function fromRow(r: ProductRow): CatalogProduct {
  return {
    id: r.id,
    name: r.name,
    per100: {
      calories: r.calories,
      protein: r.protein,
      fat: r.fat,
      carbs: r.carbs,
      fiber: r.fiber,
    },
    piece: r.piece_g ?? undefined,
    barcode: r.barcode,
    source: r.source,
  };
}

// Автоподсказки по названию. С каталогом — FTS5 + bm25; без — фильтр по FOODS.
export async function searchProducts(query: string, limit = 6): Promise<CatalogProduct[]> {
  const q = norm(query);
  if (q.length < 2) return [];

  if (isCatalogReady()) {
    try {
      const match = ftsQuery(query);
      if (!match) return [];
      const rows = await getDb().getAllAsync<ProductRow>(
        `SELECT p.* FROM cat.alias_fts f
           JOIN cat.products p ON p.id = f.product_id
          WHERE cat.alias_fts MATCH ?
          GROUP BY p.id
          ORDER BY bm25(cat.alias_fts)
          LIMIT ?`,
        match,
        limit
      );
      return rows.map(fromRow);
    } catch {
      // падаем в фолбэк
    }
  }

  return FOODS.filter(
    (f) =>
      norm(f.name).includes(q) || f.aliases.some((a) => norm(a).includes(q))
  )
    .slice(0, limit)
    .map(fromFood);
}

// Найти продукт по алиасу в сегменте текста, правило «самый длинный совпавший алиас».
// Возвращает aliasLen, чтобы вызывающий мог сравнить с рецептом.
export async function findProductByAlias(
  tokens: string[],
  segment: string
): Promise<{ product: CatalogProduct; aliasLen: number } | null> {
  const seg = norm(segment);
  const toks = tokens.map(norm);

  if (isCatalogReady()) {
    try {
      const match = toks.filter(Boolean).map((t) => `"${t}"`).join(' OR ');
      if (match) {
        const rows = await getDb().getAllAsync<ProductRow & { alias: string }>(
          `SELECT p.*, f.alias AS alias FROM cat.alias_fts f
             JOIN cat.products p ON p.id = f.product_id
            WHERE cat.alias_fts MATCH ?`,
          match
        );
        const best = pickLongestAlias(
          rows.map((r) => ({ alias: r.alias, payload: r })),
          toks,
          seg
        );
        if (best) return { product: fromRow(best.payload), aliasLen: best.alias.length };
      }
    } catch {
      // фолбэк ниже
    }
    return null;
  }

  // Фолбэк по FOODS — повторяет логику foodParser.findFood
  let best: { product: CatalogProduct; aliasLen: number } | null = null;
  FOODS.forEach((item, idx) => {
    for (const alias of item.aliases) {
      const a = norm(alias);
      const hit = a.includes(' ') ? seg.includes(a) : toks.includes(a);
      if (hit && (!best || a.length > best.aliasLen)) {
        best = { product: fromFood(item, idx), aliasLen: a.length };
      }
    }
  });
  return best;
}

// Правило longest-alias: многословный алиас → segment.includes, однословный → tokens.includes.
function pickLongestAlias<T>(
  cands: { alias: string; payload: T }[],
  tokens: string[],
  segment: string
): { alias: string; payload: T } | null {
  let best: { alias: string; payload: T } | null = null;
  for (const c of cands) {
    const a = norm(c.alias);
    const hit = a.includes(' ') ? segment.includes(a) : tokens.includes(a);
    if (hit && (!best || a.length > norm(best.alias).length)) {
      best = c;
    }
  }
  return best;
}

// Поиск по штрихкоду (только при наличии каталога).
export async function findByBarcode(code: string): Promise<CatalogProduct | null> {
  if (!isCatalogReady()) return null;
  try {
    const row = await getDb().getFirstAsync<ProductRow>(
      `SELECT * FROM cat.products WHERE barcode = ? LIMIT 1`,
      code
    );
    return row ? fromRow(row) : null;
  } catch {
    return null;
  }
}

// --- Рецепты (фолбэк по составу) ---

interface RecipeRow {
  id: number;
  name: string;
  yield_g: number | null;
}
interface RecipeItemRow {
  name: string;
  grams: number;
  calories: number;
  protein: number;
  fat: number;
  carbs: number;
  fiber: number;
}

// Найти блюдо как рецепт → сложить ингредиенты → синтетический per-100g.
export async function findRecipeByAlias(
  tokens: string[],
  segment: string
): Promise<RecipeBreakdown | null> {
  if (!isCatalogReady()) return null;
  const seg = norm(segment);
  const toks = tokens.map(norm);
  try {
    const match = toks.filter(Boolean).map((t) => `"${t}"`).join(' OR ');
    if (!match) return null;

    const cands = await getDb().getAllAsync<{ recipe_id: number; alias: string }>(
      `SELECT recipe_id, alias FROM cat.recipe_alias_fts WHERE cat.recipe_alias_fts MATCH ?`,
      match
    );
    const best = pickLongestAlias(
      cands.map((c) => ({ alias: c.alias, payload: c.recipe_id })),
      toks,
      seg
    );
    if (!best) return null;
    const recipeId = best.payload;

    const recipe = await getDb().getFirstAsync<RecipeRow>(
      `SELECT id, name, yield_g FROM cat.recipes WHERE id = ?`,
      recipeId
    );
    if (!recipe) return null;

    const items = await getDb().getAllAsync<RecipeItemRow>(
      `SELECT p.name AS name, ri.grams AS grams,
              p.calories AS calories, p.protein AS protein,
              p.fat AS fat, p.carbs AS carbs, p.fiber AS fiber
         FROM cat.recipe_items ri
         JOIN cat.products p ON p.id = ri.product_id
        WHERE ri.recipe_id = ?`,
      recipeId
    );
    if (items.length === 0) return null;

    let cal = 0, prot = 0, fat = 0, carb = 0, fib = 0, gramsSum = 0;
    for (const it of items) {
      const k = it.grams / 100;
      cal += it.calories * k;
      prot += it.protein * k;
      fat += it.fat * k;
      carb += it.carbs * k;
      fib += it.fiber * k;
      gramsSum += it.grams;
    }
    // Нормируем на 100 г готового блюда (yield_g или сумма ингредиентов).
    const total = recipe.yield_g && recipe.yield_g > 0 ? recipe.yield_g : gramsSum;
    const f = total > 0 ? 100 / total : 0;

    return {
      name: recipe.name,
      per100: {
        calories: Math.round(cal * f),
        protein: round1(prot * f),
        fat: round1(fat * f),
        carbs: round1(carb * f),
        fiber: round1(fib * f),
      },
      items: items.map((i) => ({ name: i.name, grams: i.grams })),
      pieceG: recipe.yield_g ?? undefined,
    };
  } catch {
    return null;
  }
}

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}
