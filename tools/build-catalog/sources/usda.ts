// Импорт USDA FoodData Central (public domain).
// Ожидает распакованный CSV-дамп «FoodData Central — Full Download» в dumps/usda/:
//   food.csv, food_nutrient.csv, nutrient.csv
// food_nutrient.csv огромный (~ГБ) — читаем потоково.
// EN→RU перевод названий — через курируемый dumps/usda/ru-map.csv (fdc_id,ru_name);
// продукты без RU-имени попадают в базу под английским названием (можно докинуть позже).
import fs from 'node:fs';
import path from 'node:path';
import { parse } from 'csv-parse';
import { norm } from '../schema.js';
import type { ProductSeed } from '../types.js';

// id нутриентов в USDA → наши поля (значения на 100 г)
const NUTRIENT = {
  energyKcal: '1008',
  protein: '1003',
  fat: '1004',
  carbs: '1005',
  fiber: '1079',
} as const;

const DIR = path.resolve('dumps/usda');

export function usdaAvailable(): boolean {
  return (
    fs.existsSync(path.join(DIR, 'food.csv')) &&
    fs.existsSync(path.join(DIR, 'food_nutrient.csv'))
  );
}

async function readCsv(file: string, onRow: (row: Record<string, string>) => void): Promise<void> {
  await new Promise<void>((resolve, reject) => {
    fs.createReadStream(file)
      .pipe(parse({ columns: true, skip_empty_lines: true, relax_quotes: true }))
      .on('data', onRow)
      .on('end', () => resolve())
      .on('error', reject);
  });
}

export async function loadUsda(limit?: number): Promise<ProductSeed[]> {
  if (!usdaAvailable()) {
    console.log('  · USDA: dumps/usda не найден — пропускаю');
    return [];
  }

  // 1) Курируемый перевод названий
  const ruMap = new Map<string, string>();
  const ruMapFile = path.join(DIR, 'ru-map.csv');
  if (fs.existsSync(ruMapFile)) {
    await readCsv(ruMapFile, (r) => {
      if (r.fdc_id && r.ru_name) ruMap.set(r.fdc_id, r.ru_name);
    });
    console.log(`  · USDA: загружено переводов: ${ruMap.size}`);
  }

  // 2) Имена продуктов
  const names = new Map<string, string>(); // fdc_id -> description
  await readCsv(path.join(DIR, 'food.csv'), (r) => {
    if (r.fdc_id && r.description) names.set(r.fdc_id, r.description);
  });

  // 3) Нутриенты (потоково) — собираем нужные по fdc_id
  const wanted = new Set<string>(Object.values(NUTRIENT));
  const acc = new Map<string, Partial<Record<string, number>>>();
  await readCsv(path.join(DIR, 'food_nutrient.csv'), (r) => {
    const nid = r.nutrient_id;
    if (!wanted.has(nid)) return;
    const fdc = r.fdc_id;
    const val = parseFloat(r.amount);
    if (!fdc || Number.isNaN(val)) return;
    const e = acc.get(fdc) ?? {};
    e[nid] = val;
    acc.set(fdc, e);
  });

  // 4) Сборка продуктов с полным набором калорий
  const out: ProductSeed[] = [];
  for (const [fdc, nutr] of acc) {
    const cal = nutr[NUTRIENT.energyKcal];
    if (cal === undefined) continue; // без калорий бесполезно
    const desc = ruMap.get(fdc) ?? names.get(fdc);
    if (!desc) continue;

    out.push({
      name: desc,
      per100: {
        calories: round(cal),
        protein: round(nutr[NUTRIENT.protein] ?? 0),
        fat: round(nutr[NUTRIENT.fat] ?? 0),
        carbs: round(nutr[NUTRIENT.carbs] ?? 0),
        fiber: round(nutr[NUTRIENT.fiber] ?? 0),
      },
      source: 'usda',
      sourceId: fdc,
      isIngredient: true,
      aliases: uniq([norm(desc)]),
    });
    if (limit && out.length >= limit) break;
  }
  console.log(`  · USDA: продуктов с калориями: ${out.length}`);
  return out;
}

function round(n: number): number {
  return Math.round(n * 10) / 10;
}
function uniq(a: string[]): string[] {
  return [...new Set(a.filter(Boolean))];
}
