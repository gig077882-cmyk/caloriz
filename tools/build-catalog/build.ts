// Оркестратор сборки caloriz-foods.sqlite.
//   tsx build.ts            — seed (FOODS) + USDA + OFF (если дампы есть в dumps/)
//   tsx build.ts --seed-only — только встроенный seed (быстрый, для разработки/тестов)
//
// Результат: out/caloriz-foods.sqlite + печать SHA-256 (вставить в src/db/catalogConfig.ts).
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import Database from 'better-sqlite3';
import { createSchema, norm, CATALOG_VERSION } from './schema.js';
import { RECIPES } from './recipes.js';
import { loadUsda } from './sources/usda.js';
import { loadOff } from './sources/off.js';
import type { ProductSeed } from './types.js';
// Единый источник правды для seed-каталога — массив FOODS из приложения.
import { FOODS } from '../../src/data/foods.js';

const SEED_ONLY = process.argv.includes('--seed-only');
const OUT_DIR = path.resolve('out');
const OUT_FILE = path.join(OUT_DIR, 'caloriz-foods.sqlite');

function seedFromFoods(): ProductSeed[] {
  return FOODS.map((f) => ({
    name: f.name,
    per100: { ...f.per100, fiber: 0 },
    pieceG: f.piece,
    source: 'seed' as const,
    sourceId: null,
    isIngredient: false,
    aliases: [norm(f.name), ...f.aliases.map(norm)],
  }));
}

// Дедуп: по штрихкоду (если есть), иначе по нормализованному имени + источнику.
function dedupe(products: ProductSeed[]): ProductSeed[] {
  const seen = new Set<string>();
  const out: ProductSeed[] = [];
  for (const p of products) {
    const key = p.barcode ? `bc:${p.barcode}` : `nm:${norm(p.name)}|${p.source}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(p);
  }
  return out;
}

async function main() {
  console.log(`Сборка каталога v${CATALOG_VERSION}${SEED_ONLY ? ' (seed-only)' : ''}`);

  // 1) Сбор продуктов из всех источников
  const seed = seedFromFoods();
  console.log(`  · seed (FOODS): ${seed.length}`);
  const usda = SEED_ONLY ? [] : await loadUsda();
  const off = SEED_ONLY ? [] : await loadOff();

  // Seed имеет приоритет (идёт первым) — его выверенные русские названия не вытесняются.
  const products = dedupe([...seed, ...usda, ...off]);
  console.log(`  · итого продуктов после дедупа: ${products.length}`);

  // 2) Запись в SQLite
  if (!fs.existsSync(OUT_DIR)) fs.mkdirSync(OUT_DIR, { recursive: true });
  if (fs.existsSync(OUT_FILE)) fs.rmSync(OUT_FILE);
  const db = new Database(OUT_FILE);
  createSchema(db);

  const insProduct = db.prepare(
    `INSERT INTO products (name, calories, protein, fat, carbs, fiber, piece_g, barcode, source, source_id, is_ingredient)
     VALUES (@name, @calories, @protein, @fat, @carbs, @fiber, @piece_g, @barcode, @source, @source_id, @is_ingredient)`
  );
  const insAlias = db.prepare(`INSERT INTO aliases (product_id, alias) VALUES (?, ?)`);
  const insAliasFts = db.prepare(`INSERT INTO alias_fts (alias, product_id) VALUES (?, ?)`);

  // name(norm) -> product_id, чтобы потом резолвить ингредиенты рецептов
  const idByName = new Map<string, number>();

  const writeProducts = db.transaction((items: ProductSeed[]) => {
    for (const p of items) {
      const info = insProduct.run({
        name: p.name,
        calories: p.per100.calories,
        protein: p.per100.protein,
        fat: p.per100.fat,
        carbs: p.per100.carbs,
        fiber: p.per100.fiber,
        piece_g: p.pieceG ?? null,
        barcode: p.barcode ?? null,
        source: p.source,
        source_id: p.sourceId ?? null,
        is_ingredient: p.isIngredient ? 1 : 0,
      });
      const id = Number(info.lastInsertRowid);
      idByName.set(norm(p.name), id);
      for (const a of new Set(p.aliases)) {
        insAlias.run(id, a);
        insAliasFts.run(a, id);
      }
    }
  });
  writeProducts(products);

  // 3) Рецепты (фолбэк по составу)
  const insRecipe = db.prepare(`INSERT INTO recipes (name, yield_g) VALUES (?, ?)`);
  const insRecipeAlias = db.prepare(`INSERT INTO recipe_aliases (recipe_id, alias) VALUES (?, ?)`);
  const insRecipeAliasFts = db.prepare(`INSERT INTO recipe_alias_fts (alias, recipe_id) VALUES (?, ?)`);
  const insRecipeItem = db.prepare(
    `INSERT INTO recipe_items (recipe_id, product_id, grams) VALUES (?, ?, ?)`
  );

  let recipeCount = 0;
  const writeRecipes = db.transaction(() => {
    for (const r of RECIPES) {
      // Все ингредиенты должны резолвиться — иначе пропускаем весь рецепт.
      const resolved = r.items.map((it) => ({ id: idByName.get(norm(it.product)), grams: it.grams }));
      const missing = r.items.filter((_, i) => resolved[i].id === undefined);
      if (missing.length > 0) {
        console.warn(`  ! рецепт «${r.name}» пропущен: нет продуктов ${missing.map((m) => m.product).join(', ')}`);
        continue;
      }
      const recipeId = Number(insRecipe.run(r.name, r.yieldG ?? null).lastInsertRowid);
      for (const a of new Set([norm(r.name), ...r.aliases.map(norm)])) {
        insRecipeAlias.run(recipeId, a);
        insRecipeAliasFts.run(a, recipeId);
      }
      for (const it of resolved) insRecipeItem.run(recipeId, it.id, it.grams);
      recipeCount++;
    }
  });
  writeRecipes();

  // 4) Финализация
  db.exec('PRAGMA wal_checkpoint(TRUNCATE); VACUUM;');
  const productN = db.prepare('SELECT COUNT(*) AS n FROM products').get() as { n: number };
  const aliasN = db.prepare('SELECT COUNT(*) AS n FROM aliases').get() as { n: number };
  db.close();

  const bytes = fs.statSync(OUT_FILE).size;
  const sha = sha256(OUT_FILE);

  console.log('\nГотово:');
  console.log(`  файл:      ${OUT_FILE}`);
  console.log(`  продукты:  ${productN.n}`);
  console.log(`  алиасы:    ${aliasN.n}`);
  console.log(`  рецепты:   ${recipeCount}`);
  console.log(`  размер:    ${(bytes / 1024 / 1024).toFixed(2)} МБ`);
  console.log(`  sha256:    ${sha}`);
  console.log('\n→ Залейте файл на хост и впишите CATALOG_URL + CATALOG_SHA256 в src/db/catalogConfig.ts');
}

function sha256(file: string): string {
  const h = crypto.createHash('sha256');
  h.update(fs.readFileSync(file));
  return h.digest('hex');
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
