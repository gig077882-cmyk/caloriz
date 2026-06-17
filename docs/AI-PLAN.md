# Caloriz — Локальный ИИ + большая база продуктов: полный план

## Контекст

Caloriz — офлайн-приложение для подсчёта калорий (Expo SDK 54, React Native 0.81, React 19, TypeScript strict, `expo-sqlite`). Сейчас распознавание еды — это офлайн-парсер по жёстко зашитому каталогу из 89 продуктов (`src/data/foods.ts`).

Цель — встроить **три локальных (on-device) ИИ-модуля** и заменить маленький каталог на **большую скачиваемую русскую базу продуктов** с фолбэком по составу блюда:

1. 🎤 **Голос → текст** — надиктовал, что съел → транскрипция → парсер.
2. 💬 **Текстовый ассистент** — понимает свободный текст, **ищет по большой базе**.
3. 📷 **Фото → блюда** — классификатор называет блюдо → ищем БЖУ в базе / раскладываем на состав.

Главный вывод по итогам обсуждения: «всё локально + бесплатно + несколько блюд на фото + точные граммы» одновременно недостижимо. Принятые компромиссы — ниже.

---

## Ключевые решения (зафиксировано с пользователем)

| Тема | Решение | Причина |
|---|---|---|
| Тип ИИ | **Локальный (on-device)**, не облако | приватность, офлайн |
| Текстовый ассистент | ⚡ парсер + поиск по базе · 🧠 **Qwen2.5-0.5B в 4-бит** для свободного русского текста | самая мелкая LLM с понятным русским (~0.3 ГБ, ~0.6–1 ГБ RAM) |
| Фото-распознавание | **Мультимодальная VLM — LFM2.5-VL-1.6B в 4-бит** (вариант B: разбор тарелки по блюдам + ингредиентам) | реальный разбор тарелки, а не один ярлык; 4-бит ужимает до ~700 МБ |
| Квантизация | **Сами квантуем** 16-бит → 4-бит (`llama.cpp`/GGUF или `optimum-executorch`/`.pte`) | готовый `.pte` от SW Mansion = 2.4 ГБ; 4-бит = ~700 МБ |
| Неизвестное блюдо | **Фолбэк по составу**: разложить на ингредиенты → суммировать БЖУ из базы | VLM называет блюдо/состав → маппим на базу БЖУ |
| База продуктов | **Большая, скачиваемая**, с русскими продуктами (греческий йогурт, разные творога́ и т.д.) | пользователь хочет богатый каталог |
| Источники данных | **USDA FoodData Central** (public domain) + **Open Food Facts** РФ-подмножество (ODbL) | открытые лицензии, машиночитаемые дампы |
| Запрещено | Парсинг health-diet.ru / dietadiary и подобных | закрытая лицензия, юридический риск |

### Выбор модели для фото (итог анализа)

Изначально рассматривался лёгкий классификатор, но он даёт **один ярлык на фото** и не «видит» состав тарелки. Нужен реальный разбор по блюдам/ингредиентам (вариант B) → мультимодальная VLM. Размер решается **квантизацией**, а не отказом от VLM.

| Модель | Диск (4-бит) | RAM (пик) | Вердикт |
|---|---|---|---|
| TFLite Food-классификатор | ~15–30 МБ | низкая | один ярлык, разбор только через базу рецептов — **отклонён** |
| LFM2.5-VL-450M | ~0.4 ГБ | ~0.8–1.5 ГБ | мало RAM, но качество среднее |
| **LFM2.5-VL-1.6B (4-бит)** ⭐ | **~700 МБ** | **~1.5–2.5 ГБ** | **выбран** — умнее 450M, влезает в бюджет, реальный разбор тарелки |
| LFM2.5-VL-1.6B (8-бит) | ~1.25 ГБ | ~2.5–3.5 ГБ | лучшее качество, но RAM много (телефоны 6–8+ ГБ) |
| Qwen3-VL-2B | ~1.2–1.9 ГБ | выше | лучший русский/OCR, но крупнее и больше RAM |

**Финальный выбор: LFM2.5-VL-1.6B, квантованная в 4-бит** — диск ~700 МБ, RAM ~1.5–2.5 ГБ. Квантуем сами (готовый `.pte` от SW Mansion = 2.4 ГБ, нам не подходит).

Оговорки: язык вывода может быть английским → маппим на нашу русскую базу; **граммовка всегда оценка** + ручная правка (физический предел: вес по 1 фото не даёт ни одна модель); тяжёлые тарелки VLM иногда разбирает с ошибками. Грузим модель **по запросу и выгружаем** — пока ИИ закрыт, RAM свободна.

### Стек ИИ-рантаймов

| Фича | Технология | Модель | Размер диск / RAM |
|---|---|---|---|
| 🎤 Голос → текст | `react-native-executorch` → `useSpeechToText` | Whisper-tiny (квантованный) | ~40–75 МБ |
| 💬 Текстовый ассистент | ⚡ парсер + поиск по базе (FTS5) · 🧠 LLM для свободного текста | **Qwen2.5-0.5B, 4-бит** (квантуем сами) | ~0.3 ГБ / ~0.6–1 ГБ RAM |
| 📷 Фото → блюда (разбор тарелки) | `llama.rn` (GGUF) или `react-native-executorch` (`.pte`), `react-native-vision-camera` | **LFM2.5-VL-1.6B, 4-бит** (квантуем сами) | ~700 МБ / ~1.5–2.5 ГБ RAM |

> Текстовый ассистент — два уровня: ⚡ парсер + поиск по базе (мгновенно, 0 RAM, для чёткого ввода вроде «2 яйца и 200 г риса») и 🧠 **Qwen2.5-0.5B** (понятный русский, для свободного текста/вопросов по питанию). Фото-разбор — мультимодальная VLM (LFM2.5-VL-1.6B 4-бит): фото → список блюд/ингредиентов → маппинг на базу БЖУ.

---

## Открытые вопросы (требуют решения пользователя)

1. **Объём этапа:** (а) сначала только большая БД (без dev build, обратимо) → голос/фото следующими этапами; или (б) сразу всё, включая `expo prebuild` (уход с Expo Go, необратимо для workflow).
2. **Хостинг базы `.sqlite`:** GitHub Release (бесплатно) / локальный сервер на время разработки / свой сервер-CDN.
3. **dev build** обязателен для голоса и фото (Expo Go не подключает нативные модули). Для большой БД — НЕ нужен.

---

## Архитектура данных

### Решение: отдельный файл каталога + ATTACH

- Дневник и профиль остаются в `caloriz.db` (как сейчас).
- Большой каталог — отдельный файл `caloriz-foods.sqlite`, **скачивается по требованию** в document-директорию и подключается через `ATTACH DATABASE '<docDir>/caloriz-foods.sqlite' AS cat`.
- Текущий массив `FOODS` (89 позиций) остаётся **мгновенным офлайн-фолбэком**: пока каталог не скачан — приложение работает ровно как сейчас, после скачивания становится богаче.

Плюсы: каталог версионируется и заменяется без миграции пользовательских данных; read-only; не раздувает бэкап дневника.

### Поиск: FTS5, не LIKE

`LIKE '%q%'` — линейный скан без ранжирования, не годится для десятков тысяч строк. Используем **SQLite FTS5** (включён в `expo-sqlite` на нативе по умолчанию; на web сломан — но приложение мобильное):
- токенайзер `unicode61 remove_diacritics 2` (+ ё→е нормализация на стороне приложения, как в текущем `norm()`);
- `prefix='2 3 4'` для автоподсказок;
- ранжирование `bm25()`;
- индекс строится **офлайн в пайплайне** — телефон не платит за построение.

### Схема `caloriz-foods.sqlite` (строит пайплайн)

```sql
PRAGMA user_version = 1;            -- версия каталога

CREATE TABLE products (
  id        INTEGER PRIMARY KEY,
  name      TEXT NOT NULL,
  calories  REAL NOT NULL,
  protein   REAL NOT NULL DEFAULT 0,
  fat       REAL NOT NULL DEFAULT 0,
  carbs     REAL NOT NULL DEFAULT 0,
  fiber     REAL NOT NULL DEFAULT 0,
  piece_g   REAL,                   -- граммов в 1 "штуке"/порции, nullable
  barcode   TEXT,                   -- EAN из OFF, nullable
  source    TEXT NOT NULL,          -- 'usda' | 'off' | 'seed'
  source_id TEXT,                   -- fdc_id / off code (происхождение)
  is_ingredient INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX idx_products_barcode ON products(barcode);

CREATE TABLE aliases (
  id         INTEGER PRIMARY KEY,
  product_id INTEGER NOT NULL REFERENCES products(id),
  alias      TEXT NOT NULL          -- нормализовано: lower, ё->е
);
CREATE INDEX idx_aliases_product ON aliases(product_id);

CREATE VIRTUAL TABLE alias_fts USING fts5(
  alias,
  product_id UNINDEXED,
  tokenize = "unicode61 remove_diacritics 2",
  prefix = '2 3 4'
);

CREATE TABLE recipes (
  id       INTEGER PRIMARY KEY,
  name     TEXT NOT NULL,           -- напр. 'Борщ'
  yield_g  REAL                     -- вес готового блюда для нормировки на 100 г
);
CREATE TABLE recipe_aliases (
  recipe_id INTEGER NOT NULL REFERENCES recipes(id),
  alias     TEXT NOT NULL
);
CREATE TABLE recipe_items (
  id         INTEGER PRIMARY KEY,
  recipe_id  INTEGER NOT NULL REFERENCES recipes(id),
  product_id INTEGER NOT NULL REFERENCES products(id),
  grams      REAL NOT NULL
);
CREATE INDEX idx_recipe_items_recipe ON recipe_items(recipe_id);
```

**Разложение блюда по составу:** сумма по позициям `per100 * grams/100`, делённая на `yield_g` (или на сумму граммов, если `yield_g` пуст) → синтетический per-100g блюда, который сразу подходит к текущему пайплайну расчёта.

### Поток распознавания (фолбэк по составу)

```
блюдо (из текста/голоса/фото)
   │
   ├─ прямое совпадение в products ──► берём БЖУ
   │
   ├─ нет → recipes (блюдо → ингредиенты с граммами)
   │         └─► находим каждый ингредиент в products → суммируем → синтетический per100
   │
   └─ совсем нет → ручной ввод / правка
```

---

## Фазы реализации

### Фаза A — Большая база + поиск из БД + фолбэк (БЕЗ dev build) ⭐ старт

Чистый офлайн, работает в Expo Go. Сразу улучшает и парсер, и ручное добавление.

#### Новые файлы

- **`src/db/catalog.ts`** — слой доступа к каталогу: скачивание, attach, версионирование, поиск.
  ```ts
  export interface CatalogProduct {
    id: number; name: string;
    per100: { calories: number; protein: number; fat: number; carbs: number; fiber: number };
    piece?: number; barcode?: string | null; source: string;
  }
  export type CatalogState = 'absent' | 'downloading' | 'ready' | 'error';

  export function getCatalogState(): CatalogState;
  export async function isCatalogInstalled(): Promise<boolean>;
  export async function attachCatalog(): Promise<boolean>;
  export async function downloadCatalog(opts?: { onProgress?: (recv: number, total: number) => void }): Promise<void>;
  export async function removeCatalog(): Promise<void>;

  export async function searchProducts(query: string, limit?: number): Promise<CatalogProduct[]>;
  export async function findProductByAlias(tokens: string[], segment: string): Promise<{ product: CatalogProduct; aliasLen: number } | null>;
  export async function findByBarcode(code: string): Promise<CatalogProduct | null>;

  export interface RecipeBreakdown {
    name: string;
    per100: { calories: number; protein: number; fat: number; carbs: number; fiber: number };
    items: { name: string; grams: number }[];
    pieceG?: number;
  }
  export async function findRecipeByAlias(tokens: string[], segment: string): Promise<RecipeBreakdown | null>;
  ```
  - `searchProducts` (attached): `SELECT p.* FROM cat.alias_fts f JOIN cat.products p ON p.id=f.product_id WHERE cat.alias_fts MATCH ? ORDER BY bm25(cat.alias_fts) LIMIT ?`, запрос → префиксный терм `"<norm>*"`, дедуп по id. Без attach — фильтр по `FOODS` (текущая логика `searchFoods`).
  - `findProductByAlias` воспроизводит текущую семантику **самого длинного совпавшего алиаса**: кандидаты через FTS `MATCH`, затем в JS — правило (многословный алиас → `segment.includes`, однословный → `tokens.includes`), возвращает `aliasLen`. Без attach — скан `FOODS`.
  - `findRecipeByAlias` — то же по `recipe_aliases`, join `recipe_items→products`, синтетический per100.

- **`src/db/catalogConfig.ts`**
  ```ts
  export const CATALOG_FILENAME = 'caloriz-foods.sqlite';
  export const CATALOG_VERSION = 1;             // == user_version в файле
  export const CATALOG_URL = 'https://<host>/caloriz-foods-v1.sqlite';
  export const CATALOG_SHA256 = '<hex>';        // проверка целостности
  export const ATTRIBUTION = 'Данные: USDA FoodData Central (public domain) и Open Food Facts (ODbL).';
  ```

- **`src/screens/CatalogScreen.tsx`** — экран/модалка докачки (opt-in). Состояния: не установлено («Скачать ~X МБ, лучше по Wi-Fi») / качается (прогресс) / готово («База v1 · N продуктов» + «Удалить» + текст **ATTRIBUTION** по ODbL). Стиль — как карточки в `ProfileScreen.tsx`. Открывается из профиля.

- **`tools/build-catalog/`** — build-time Node-скрипт (НЕ в приложении), собирает `caloriz-foods.sqlite`:
  - `package.json` — `better-sqlite3`, `csv-parse`, встроенный `fetch`.
  - `build.ts` — оркестратор: DDL + `user_version` → вставка данных → `alias_fts` → `VACUUM` → печать счётчиков и размера → SHA256 (вставить в `catalogConfig.ts`) → загрузка на хост.
  - `sources/usda.ts` — парс CSV USDA FDC (`food.csv`, `food_nutrient.csv`, `nutrient.csv`), маппинг nutrient-id → cal/protein/fat/carbs/fiber на 100 г, `is_ingredient=1`. EN→RU словарь `ru-map.csv` (курируется).
  - `sources/off.ts` — экспорт Open Food Facts (JSONL/CSV), фильтр `countries_tags ~ en:russia` / `lang=ru`, только с полным per-100g + barcode (творог, греческий йогурт и т.д.), `source='off'`.
  - `recipes.ts` — курируемые рецепты блюд (борщ, плов, оливье…), сид из текущих «блюд» в `foods.ts`.
  - `aliases.ts` — генерация русских словоформ; сид из `src/data/foods.ts`; FTS-префикс для длинного хвоста.

#### Изменяемые файлы

- **`src/db/database.ts`** — добавить `export function getDb(): SQLite.SQLiteDatabase { return requireDb(); }`, чтобы `catalog.ts` делал ATTACH на том же соединении. Таблицы не трогаем. `initDatabase()` без изменений; attach — best-effort после init.

- **`src/utils/foodParser.ts`** (sync → async) — вся логика токенизации/количеств/единиц/граммов сохраняется (`splitSegments`, `findQtyUnit`, `gramsFor`, `FIXED_GRAMS`, `WORD_NUM`, `UNIT_WORDS`, `norm`, `round1`). Меняется только поиск:
  - `gramsFor` принимает `{ piece?: number }` вместо `FoodItem`.
  - `parseSegment` → `async`: tokenize → `findProductByAlias` → иначе `findRecipeByAlias` → иначе `matched:false`.
  - `export async function parseFood(text: string): Promise<ParsedItem[]>` = `Promise.all(splitSegments(text).map(parseSegment))` (порядок сохраняется).
  - `sumParsed` без изменений. В `ParsedItem` опционально добавить `source?: string` / `isRecipe?: boolean`.

- **`src/screens/AssistantScreen.tsx`** — `send(raw)` → `async`; `const items = await parseFood(raw)`. Опционально временный пузырь «Считаю…». Остальное (matched/unknown, `ResultCard`, `saveResult`) без изменений.

- **`src/components/AddFoodModal.tsx`** — убрать локальный `searchFoods`, использовать `searchProducts`. Заменить рендер-вызов на debounce-эффект с отменой:
  ```ts
  const [suggestions, setSuggestions] = useState<CatalogProduct[]>([]);
  useEffect(() => {
    if (picked || name.trim().length < 2) { setSuggestions([]); return; }
    let alive = true;
    const t = setTimeout(async () => {
      const r = await searchProducts(name, 6);
      if (alive) setSuggestions(r);
    }, 150);
    return () => { alive = false; clearTimeout(t); };
  }, [name, picked]);
  ```
  `choose(f)` принимает `CatalogProduct` (`f.per100.*`, `f.piece`).

- **`App.tsx`** — после `await initDatabase()` вызвать `await attachCatalog()` в try/catch (сбой не блокирует запуск; фолбэк на `FOODS`).

- **`app.json`** — `"expo-sqlite"` → `["expo-sqlite", { "enableFTS": true }]`.

- **`package.json`** — `npx expo install expo-file-system` (обязательно), `expo-asset` (опционально).

#### Механизм докачки (expo API, SDK 54)

```ts
import { File, Paths } from 'expo-file-system';
const dest = new File(Paths.document, CATALOG_FILENAME);
const tmp  = new File(Paths.cache, CATALOG_FILENAME + '.part');
const out  = await File.downloadFileAsync(CATALOG_URL, tmp); // out.uri
// проверить размер + sha256 → out.move(dest) → attachCatalog()
```
- Качаем в `Paths.cache`, проверяем, затем `move` в `Paths.document` (чтобы недокачка не считалась установленной).
- ATTACH требует абсолютный путь — нормализовать URI (убрать `file://`), проверить на обеих платформах.
- Прогресс: `downloadFileAsync` резолвится только по завершении; для прогресс-бара — `createDownloadResumable` из `expo-file-system/legacy` (есть в 54, удалён в 55 — изолировать за одной функцией). Для v1 допустим неопределённый спиннер.

### Фаза B — Переход на development build (ГЕЙТ для голоса/фото)

- `npx expo prebuild` → появятся `android/`, `ios/`.
- Включить **New Architecture** (Fabric/TurboModules) — нужно для ExecuTorch (на SDK 54 явно, на 55+ по умолчанию).
- Сборка под Android: EAS или локальный Gradle (на этой Windows-машине iOS не собрать).
- **Необратимо** для workflow (уход с Expo Go). Всё текущее (БД, экраны, шрифты) продолжает работать.

### Фаза C — Голос → текст

- `npx expo install react-native-executorch` (+ resource-fetcher).
- Скачиваемая Whisper-tiny (~40–75 МБ), `useSpeechToText` (транскрипция аудиофайла; запись — `expo-audio`).
- В `AssistantScreen` добавить кнопку микрофона: запись → транскрипция → подставить текст в `parseFood`.

### Фаза D — Фото → блюда (разбор тарелки через VLM)

**Модель: LFM2.5-VL-1.6B, 4-бит (квантуем сами).** Диск ~700 МБ, RAM ~1.5–2.5 ГБ.

Шаги:
- **Самостоятельная квантизация** (этап `tools/quantize-vlm/`, на ПК): 16-бит чекпойнт → 4-бит. Путь GGUF (`llama.cpp` → `llama.rn`) или `.pte` (`optimum-executorch` → `react-native-executorch`). Выбрать рантайм по результатам теста на устройстве.
- `npx expo install react-native-vision-camera` (+ выбранный рантайм: `llama.rn` или `react-native-executorch`).
- Скачиваемая модель ~700 МБ (opt-in, в document-директорию, как каталог в Фазе A).
- **Загрузка по запросу / выгрузка** при выходе — экономия RAM.
- Поток: фото → VLM по промпту → JSON со списком блюд/ингредиентов (+ оценка порции) → каждое имя → `findProductByAlias` / `findRecipeByAlias` → карточка с правкой порции ползунком.
- Язык вывода может быть EN → маппим на русскую базу. Граммовка — оценка + ручная правка.

> Точность по блюдам/порциям «из коробки» ограничена. Максимум — **дообучение (LoRA)** LFM2.5-VL-1.6B на Food2K/Nutrition5k, но это облачный GPU (на GTX 1660 SUPER 6 ГБ не тянет) — отдельный опциональный этап.

---

## Стратегия async-миграции

- `parseFood` sync→async: единственный вызов — `AssistantScreen.send` (делаем async + await).
- `searchFoods` приватен для `AddFoodModal` → заменён на async `searchProducts` через debounce-эффект с отменой (убирает гонки подсказок).
- `sumParsed` остаётся sync.
- TS strict: явные `Promise<...>`, guard на неинициализированную БД, `barcode?: string | null`.

---

## Проверка / тестирование

1. **Пайплайн:** запустить `build.ts` → счётчики строк, `user_version=1`, выборка FTS возвращает ожидаемые RU-продукты, суммы рецептов в допуске.
2. **Паритет:** прогнать 89 имён/алиасов `FOODS` через `findProductByAlias` на seed-only каталоге → совпадение с текущим `findFood` (правило longest-alias).
3. **Регрессия парсера:** «2 яйца и тарелка борща» и т.п. через async `parseFood` → граммы/калории не изменились для seed-данных.
4. **Без докачки:** каталог отсутствует → поведение как сейчас (фолбэк `FOODS`).
5. **Докачка:** `CATALOG_URL` → локальный статик-сервер; download → sha → move → attach → проверка версии; OFF-продукт находится по имени и по штрихкоду.
6. **Рецепт-фолбэк:** блюдо только как рецепт → возвращает суммированный per100, `matched:true`.
7. **Версия:** v2 → бамп `CATALOG_VERSION` → приложение видит устаревший каталог, перекачивает, дневник не теряется.
8. `npx tsc --noEmit` (strict) + запуск на устройстве/эмуляторе (FTS5 — только натив).

---

## Риски

- **ODbL (Open Food Facts):** обязательна атрибуция — показать ATTRIBUTION в экране каталога/профиля; хранить `source`/`source_id`. USDA — public domain, без обязательств.
- **Размер базы:** OFF РФ + USDA — десятки МБ. Курировать (выкидывать неполные строки), `VACUUM`, опц. gzip на хосте; предупредить про Wi-Fi; хранить в document-директории.
- **FTS5:** только натив (web сломан) — приложение мобильное, ок; `enableFTS:true`. Индекс собирается офлайн; оставить LIKE-фолбэк по seed на случай отсутствия расширения.
- **Async-гонки:** debounce + отмена в AddFoodModal; `Promise.all` сохраняет порядок.
- **Формат пути ATTACH:** нормализовать `file://` URI; тест на обеих платформах.
- **expo-file-system new vs legacy:** новый `File`/`Paths`; `/legacy` только для прогресса докачки (удалён в 55) — за одной функцией.
- **Качество русских алиасов:** автосклонение несовершенно — курировать топ-продукты, остальное через FTS-префикс.
- **dev build (фазы C/D):** необратим для workflow; iOS с Windows не собрать.
- **Граммовка по фото:** всегда оценка; честно показывать как «≈» + ручная правка.

---

## Критичные файлы

- `src/db/catalog.ts` *(новый)* — download/attach/search/recipe.
- `src/db/catalogConfig.ts` *(новый)* — URL/версия/sha/атрибуция.
- `src/db/database.ts` — экспорт `getDb`, attach на старте.
- `src/utils/foodParser.ts` — sync→async + фолбэк по составу.
- `src/components/AddFoodModal.tsx` — async-подсказки с debounce.
- `src/screens/AssistantScreen.tsx` — async `parseFood`.
- `src/screens/CatalogScreen.tsx` *(новый)* — UX докачки.
- `tools/build-catalog/` *(новый)* — импорт-пайплайн USDA + OFF + рецепты.
- `App.tsx`, `app.json`, `package.json` — подключение.

---

## Источники

- ExecuTorch (голос/LLM on-device): https://executorch.swmansion.com/ , v0.8.0 — https://swmansion.com/blog/react-native-executorch-v0.8.0-a-library-milestone/
- LFM2-VL `.pte` (2.43 ГБ): https://huggingface.co/software-mansion/react-native-executorch-lfm-2.5/tree/v0.8.0/lfm2.5-VL-1.6B
- TFLite + vision-camera (фото): https://reactnativerelay.com/article/react-native-on-device-ai-run-llms-locally-executorch-react-native-ai
- Passio Nutrition-AI (мульти-блюда = облако/платно): https://passio.gitbook.io/nutrition-ai
- Open Food Facts data (ODbL): https://world.openfoodfacts.org/data
- USDA FoodData Central (public domain): https://fdc.nal.usda.gov/
