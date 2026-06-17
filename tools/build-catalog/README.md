# build-catalog — сборка большой базы продуктов

Офлайн-пайплайн, который собирает `caloriz-foods.sqlite` (read-only каталог,
который приложение качает по требованию и подключает через `ATTACH`).

> Это **build-time инструмент**, он НЕ входит в приложение. Запускается на ПК.

## Установка

```bash
cd tools/build-catalog
npm install
```

## Сборка

```bash
# Только встроенный seed (FOODS из приложения) — быстро, без внешних дампов.
npm run build:seed

# Полная сборка: seed + USDA + Open Food Facts (нужны дампы, см. ниже).
npm run build
```

Результат: `out/caloriz-foods.sqlite`. В конце печатается размер и **SHA-256** —
впишите его и `CATALOG_URL` в `src/db/catalogConfig.ts`, затем залейте файл на хост
(GitHub Release / CDN).

## Внешние дампы (для полной сборки)

Положите рядом, скрипт подхватит их автоматически (если файлов нет — источник пропускается):

- **USDA FoodData Central** (public domain) — `dumps/usda/`:
  `food.csv`, `food_nutrient.csv`, `nutrient.csv` (Full Download).
  Перевод названий — курируемый `dumps/usda/ru-map.csv` (колонки `fdc_id,ru_name`).
  Источник: https://fdc.nal.usda.gov/download-datasets

- **Open Food Facts** (ODbL — обязательна атрибуция) — `dumps/off/`:
  `openfoodfacts-products.jsonl` (по продукту в строке). Фильтруется по РФ + полный per-100g.
  Источник: https://world.openfoodfacts.org/data

## Схема

См. `schema.ts`. Должна совпадать с тем, что читает `src/db/catalog.ts`:
`products`, `aliases`, `alias_fts` (FTS5), `recipes`, `recipe_aliases`,
`recipe_alias_fts` (FTS5), `recipe_items`. Версия — `PRAGMA user_version`,
должна совпадать с `CATALOG_VERSION` в `catalogConfig.ts`.

## Лицензии

- USDA FDC — public domain, без обязательств.
- Open Food Facts — ODbL: обязательна атрибуция (показывается в приложении, экран «База продуктов»).
