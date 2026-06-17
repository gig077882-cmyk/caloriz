// Конфигурация скачиваемого каталога продуктов (большая база БЖУ).
// Файл собирается офлайн-пайплайном tools/build-catalog и кладётся на хост.
// Приложение качает его по требованию, проверяет целостность и подключает через ATTACH.

export const CATALOG_FILENAME = 'caloriz-foods.sqlite';

// Версия схемы/данных каталога. Должна совпадать с PRAGMA user_version в файле.
// Бамп версии → приложение перекачает каталог (дневник пользователя не трогается).
export const CATALOG_VERSION = 1;

// Откуда качаем. Хостинг — GitHub Releases (бесплатно, отдаёт прямой файл).
// Формат: https://github.com/<owner>/<repo>/releases/download/<tag>/<asset>
// Тег релиза = catalog-v<версия>, ассет = CATALOG_FILENAME.
export const CATALOG_URL =
  'https://github.com/gig077882-cmyk/caloriz/releases/download/catalog-v1/caloriz-foods.sqlite';

// SHA-256 файла в hex (печатает build.ts при сборке каталога).
// Значение ниже — для seed-сборки (60 продуктов). При пересборке с полными
// источниками USDA+OFF обновите хэш выводом `npm run build`.
export const CATALOG_SHA256 =
  'daebbfb257f2e482a17022e223f6084d678d0bdf53d7873a3174474560eaf109';

// Обязательная атрибуция Open Food Facts (ODbL). USDA — public domain, без обязательств.
export const ATTRIBUTION =
  'Данные: USDA FoodData Central (public domain) и Open Food Facts (ODbL).';
