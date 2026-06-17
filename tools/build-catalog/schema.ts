// DDL каталога. Схема ДОЛЖНА совпадать с тем, что читает приложение (src/db/catalog.ts):
// products / aliases / alias_fts / recipes / recipe_aliases / recipe_alias_fts / recipe_items.
// FTS-токенайзер — unicode61 remove_diacritics 2 (на стороне приложения ещё нормализуем ё→е).
import type Database from 'better-sqlite3';

export const CATALOG_VERSION = 1;

export function createSchema(db: Database.Database): void {
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA user_version = ${CATALOG_VERSION};

    CREATE TABLE products (
      id            INTEGER PRIMARY KEY,
      name          TEXT NOT NULL,
      calories      REAL NOT NULL,
      protein       REAL NOT NULL DEFAULT 0,
      fat           REAL NOT NULL DEFAULT 0,
      carbs         REAL NOT NULL DEFAULT 0,
      fiber         REAL NOT NULL DEFAULT 0,
      piece_g       REAL,                  -- граммов в 1 шт/порции, nullable
      barcode       TEXT,                  -- EAN из OFF, nullable
      source        TEXT NOT NULL,         -- 'usda' | 'off' | 'seed'
      source_id     TEXT,                  -- fdc_id / off code
      is_ingredient INTEGER NOT NULL DEFAULT 0
    );
    CREATE INDEX idx_products_barcode ON products(barcode);

    CREATE TABLE aliases (
      id         INTEGER PRIMARY KEY,
      product_id INTEGER NOT NULL REFERENCES products(id),
      alias      TEXT NOT NULL            -- нормализовано: lower, ё->е
    );
    CREATE INDEX idx_aliases_product ON aliases(product_id);

    CREATE VIRTUAL TABLE alias_fts USING fts5(
      alias,
      product_id UNINDEXED,
      tokenize = "unicode61 remove_diacritics 2",
      prefix = '2 3 4'
    );

    CREATE TABLE recipes (
      id      INTEGER PRIMARY KEY,
      name    TEXT NOT NULL,
      yield_g REAL                         -- вес готового блюда для нормировки на 100 г
    );
    CREATE TABLE recipe_aliases (
      recipe_id INTEGER NOT NULL REFERENCES recipes(id),
      alias     TEXT NOT NULL
    );
    CREATE VIRTUAL TABLE recipe_alias_fts USING fts5(
      alias,
      recipe_id UNINDEXED,
      tokenize = "unicode61 remove_diacritics 2",
      prefix = '2 3 4'
    );

    CREATE TABLE recipe_items (
      id         INTEGER PRIMARY KEY,
      recipe_id  INTEGER NOT NULL REFERENCES recipes(id),
      product_id INTEGER NOT NULL REFERENCES products(id),
      grams      REAL NOT NULL
    );
    CREATE INDEX idx_recipe_items_recipe ON recipe_items(recipe_id);
  `);
}

// ё → е, нижний регистр — та же нормализация, что в приложении.
export function norm(s: string): string {
  return s.toLowerCase().replace(/ё/g, 'е').trim();
}
