// Офлайн-парсер еды из текста. Без нейросети: разбиваем фразу на позиции,
// извлекаем количество и единицу, ищем продукт в каталоге, считаем БЖУ по граммовке.
// Поиск идёт через src/db/catalog (большая база с фолбэком на встроенный FOODS),
// а если продукт не найден — пытаемся разложить блюдо на состав (рецепт).
// Пример: «2 яйца и тарелка борща» → [Яйцо ×2 (110 г), Борщ (300 г)].
import { findProductByAlias, findRecipeByAlias } from '../db/catalog';

export interface ParsedItem {
  name: string; // название (из каталога либо исходный текст)
  grams: number;
  calories: number;
  protein: number;
  fat: number;
  carbs: number;
  fiber: number;
  matched: boolean; // нашли ли в каталоге
  isRecipe?: boolean; // найдено как блюдо-рецепт (разложено по составу)
  source?: string; // 'usda' | 'off' | 'seed'
  raw: string; // исходный фрагмент текста
}

// ё → е и нижний регистр — чтобы совпадало независимо от написания
function norm(s: string): string {
  return s.toLowerCase().replace(/ё/g, 'е').trim();
}

// Числа словами
const WORD_NUM: Record<string, number> = {
  'пол': 0.5, 'половина': 0.5, 'половину': 0.5,
  'один': 1, 'одна': 1, 'одно': 1, 'одну': 1,
  'два': 2, 'две': 2, 'пара': 2, 'пару': 2, 'парочка': 2,
  'три': 3, 'четыре': 4, 'пять': 5, 'шесть': 6, 'семь': 7,
  'восемь': 8, 'девять': 9, 'десять': 10,
};

// Единицы измерения → как трактовать количество
type UnitKind =
  | { kind: 'g' } // граммы
  | { kind: 'kg' } // килограммы
  | { kind: 'ml' } // миллилитры (~граммы)
  | { kind: 'l' } // литры
  | { kind: 'piece' } // штуки/ломтики
  | { kind: 'glass' } // стакан 250
  | { kind: 'cup' } // чашка/кружка 200
  | { kind: 'plate' } // тарелка 300
  | { kind: 'tbsp' } // столовая ложка 15
  | { kind: 'tsp' } // чайная ложка 5
  | { kind: 'portion' }; // порция → вес штуки из каталога

const UNIT_WORDS: Array<{ words: string[]; unit: UnitKind }> = [
  { words: ['кг', 'килограмм', 'килограмма', 'килограммов'], unit: { kind: 'kg' } },
  { words: ['грамм', 'грамма', 'граммов', 'грам', 'гр', 'г'], unit: { kind: 'g' } },
  { words: ['мл', 'миллилитр', 'миллилитров'], unit: { kind: 'ml' } },
  { words: ['литр', 'литра', 'литров', 'л'], unit: { kind: 'l' } },
  { words: ['шт', 'штук', 'штука', 'штуки', 'штучка', 'штучки'], unit: { kind: 'piece' } },
  { words: ['ломтик', 'ломтика', 'ломтиков', 'кусок', 'куска', 'кусков', 'кусочек', 'кусочка'], unit: { kind: 'piece' } },
  { words: ['стакан', 'стакана', 'стаканов'], unit: { kind: 'glass' } },
  { words: ['чашка', 'чашки', 'кружка', 'кружки'], unit: { kind: 'cup' } },
  { words: ['тарелка', 'тарелки', 'тарелку'], unit: { kind: 'plate' } },
  { words: ['ложка', 'ложки', 'ложек', 'столовая'], unit: { kind: 'tbsp' } },
  { words: ['чайная'], unit: { kind: 'tsp' } },
  { words: ['порция', 'порции', 'порцию', 'порций'], unit: { kind: 'portion' } },
];

const FIXED_GRAMS: Partial<Record<UnitKind['kind'], number>> = {
  glass: 250, cup: 200, plate: 300, tbsp: 15, tsp: 5,
};

// Разбить фразу на отдельные позиции
function splitSegments(text: string): string[] {
  return norm(text)
    .split(/\n|,|;|\bи\b|\+|\bплюс\b|\bда\b/)
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
}

// Найти количество и единицу в токенах
function findQtyUnit(tokens: string[]): { qty: number | null; unit: UnitKind | null } {
  let qty: number | null = null;
  let unit: UnitKind | null = null;

  for (const t of tokens) {
    // число цифрами: «200», «1.5», «1,5»
    if (qty === null) {
      const num = t.replace(',', '.');
      if (/^\d+(\.\d+)?$/.test(num)) {
        qty = parseFloat(num);
        continue;
      }
      if (WORD_NUM[t] !== undefined) {
        qty = WORD_NUM[t];
        continue;
      }
    }
    // единица
    if (unit === null) {
      for (const u of UNIT_WORDS) {
        if (u.words.includes(t)) {
          unit = u.unit;
          break;
        }
      }
    }
  }
  return { qty, unit };
}

// Сколько граммов в позиции. piece — вес 1 шт/порции, если у продукта он задан.
function gramsFor(piece: number | undefined, qty: number | null, unit: UnitKind | null): number {
  const pieceG = piece ?? 100;

  if (unit) {
    switch (unit.kind) {
      case 'g': return qty ?? 100;
      case 'kg': return (qty ?? 1) * 1000;
      case 'ml': return qty ?? 100;
      case 'l': return (qty ?? 1) * 1000;
      case 'piece': return (qty ?? 1) * pieceG;
      case 'portion': return (qty ?? 1) * pieceG;
      default: return (qty ?? 1) * (FIXED_GRAMS[unit.kind] ?? 100);
    }
  }
  // Без единицы
  if (qty !== null) {
    // есть «штучный» вес → считаем штуки, иначе число = граммы
    return piece ? qty * piece : qty;
  }
  // Ничего не указано → одна порция
  return pieceG;
}

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

// Разобрать одну позицию: продукт из каталога → иначе рецепт-блюдо → иначе не найдено.
async function parseSegment(seg: string): Promise<ParsedItem> {
  const tokens = seg.split(/[^a-zа-я0-9.,]+/i).filter(Boolean);
  const { qty, unit } = findQtyUnit(tokens);

  // 1) Прямой продукт
  const product = await findProductByAlias(tokens, seg);

  // 2) Рецепт-блюдо (фолбэк по составу). Берём то совпадение, чей алиас длиннее
  //    (то же правило «самого конкретного», что и внутри каталога).
  const recipe = await findRecipeByAlias(tokens, seg);

  const useRecipe =
    recipe !== null &&
    (product === null || recipe.name.length > product.aliasLen);

  if (useRecipe && recipe) {
    const grams = Math.round(gramsFor(recipe.pieceG, qty, unit));
    const k = grams / 100;
    const p = recipe.per100;
    return {
      name: recipe.name,
      grams,
      calories: Math.round(p.calories * k),
      protein: round1(p.protein * k),
      fat: round1(p.fat * k),
      carbs: round1(p.carbs * k),
      fiber: round1(p.fiber * k),
      matched: true,
      isRecipe: true,
      raw: seg,
    };
  }

  if (product) {
    const grams = Math.round(gramsFor(product.product.piece, qty, unit));
    const k = grams / 100;
    const p = product.product.per100;
    return {
      name: product.product.name,
      grams,
      calories: Math.round(p.calories * k),
      protein: round1(p.protein * k),
      fat: round1(p.fat * k),
      carbs: round1(p.carbs * k),
      fiber: round1(p.fiber * k),
      matched: true,
      source: product.product.source,
      raw: seg,
    };
  }

  return {
    name: seg,
    grams: 0, calories: 0, protein: 0, fat: 0, carbs: 0, fiber: 0,
    matched: false,
    raw: seg,
  };
}

// Главная функция: текст → список позиций (порядок сохраняется).
export async function parseFood(text: string): Promise<ParsedItem[]> {
  return Promise.all(splitSegments(text).map(parseSegment));
}

// Итоги по распознанным позициям
export function sumParsed(items: ParsedItem[]): {
  calories: number; protein: number; fat: number; carbs: number; fiber: number;
} {
  return items.filter((i) => i.matched).reduce(
    (acc, i) => ({
      calories: acc.calories + i.calories,
      protein: round1(acc.protein + i.protein),
      fat: round1(acc.fat + i.fat),
      carbs: round1(acc.carbs + i.carbs),
      fiber: round1(acc.fiber + i.fiber),
    }),
    { calories: 0, protein: 0, fat: 0, carbs: 0, fiber: 0 }
  );
}
