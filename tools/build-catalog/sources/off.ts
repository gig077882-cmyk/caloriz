// Импорт Open Food Facts (ODbL — обязательна атрибуция; см. ATTRIBUTION в приложении).
// Ожидает JSONL-экспорт OFF в dumps/off/openfoodfacts-products.jsonl (по одному продукту в строке).
// Полный дамп огромный — читаем потоково и жёстко фильтруем:
//   - страна Россия (countries_tags ~ en:russia) ИЛИ русское название;
//   - есть product_name и полный per-100g (energy-kcal, proteins, fat, carbs);
//   - есть штрихкод.
import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';
import { norm } from '../schema.js';
import type { ProductSeed } from '../types.js';

const FILE = path.resolve('dumps/off/openfoodfacts-products.jsonl');

export function offAvailable(): boolean {
  return fs.existsSync(FILE);
}

interface OffProduct {
  code?: string;
  product_name?: string;
  product_name_ru?: string;
  countries_tags?: string[];
  lang?: string;
  nutriments?: Record<string, number | string>;
}

export async function loadOff(limit?: number): Promise<ProductSeed[]> {
  if (!offAvailable()) {
    console.log('  · OFF: dumps/off/openfoodfacts-products.jsonl не найден — пропускаю');
    return [];
  }

  const out: ProductSeed[] = [];
  const rl = readline.createInterface({
    input: fs.createReadStream(FILE),
    crlfDelay: Infinity,
  });

  for await (const line of rl) {
    if (!line.trim()) continue;
    let p: OffProduct;
    try {
      p = JSON.parse(line);
    } catch {
      continue;
    }

    const name = p.product_name_ru || p.product_name;
    if (!name || !p.code) continue;

    const isRu =
      (p.countries_tags?.includes('en:russia') ?? false) ||
      p.lang === 'ru' ||
      !!p.product_name_ru;
    if (!isRu) continue;

    const n = p.nutriments ?? {};
    const cal = num(n['energy-kcal_100g'] ?? n['energy-kcal']);
    const prot = num(n['proteins_100g'] ?? n['proteins']);
    const fat = num(n['fat_100g'] ?? n['fat']);
    const carbs = num(n['carbohydrates_100g'] ?? n['carbohydrates']);
    const fiber = num(n['fiber_100g'] ?? n['fiber']);
    if (cal === null || prot === null || fat === null || carbs === null) continue;

    out.push({
      name: name.trim(),
      per100: {
        calories: round(cal),
        protein: round(prot),
        fat: round(fat),
        carbs: round(carbs),
        fiber: round(fiber ?? 0),
      },
      barcode: p.code,
      source: 'off',
      sourceId: p.code,
      isIngredient: false,
      aliases: [norm(name)],
    });
    if (limit && out.length >= limit) break;
  }

  rl.close();
  console.log(`  · OFF: продуктов РФ с полным БЖУ: ${out.length}`);
  return out;
}

function num(v: number | string | undefined): number | null {
  if (v === undefined || v === '') return null;
  const x = typeof v === 'number' ? v : parseFloat(v);
  return Number.isNaN(x) ? null : x;
}
function round(n: number): number {
  return Math.round(n * 10) / 10;
}
