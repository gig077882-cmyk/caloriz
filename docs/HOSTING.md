# Хостинг каталога продуктов на GitHub Releases

Приложение качает большую базу `caloriz-foods.sqlite` по требованию (экран
«Распознавание еды» в профиле). Хостим файл бесплатно через **GitHub Releases** —
он отдаёт прямую ссылку на ассет, без лимитов на скачивание, без своего сервера.

Файл собирается офлайн: `tools/build-catalog/out/caloriz-foods.sqlite`
(сейчас seed-сборка: 60 продуктов, 3 рецепта, 0.10 МБ,
sha256 `daebbfb257f2e482a17022e223f6084d678d0bdf53d7873a3174474560eaf109`).

## 1. Создать репозиторий и запушить код

На этой машине нет `gh` и git-remote ещё не настроен. Создайте репо на github.com
(например `caloriz`), затем:

```bash
cd /e/Caloriz
git add -A
git commit -m "Caloriz: каталог продуктов + офлайн ИИ (голос/фото)"
git branch -M main
git remote add origin https://github.com/gig077882-cmyk/caloriz.git
git push -u origin main
```

## 2. Прописать URL каталога в приложении

В `src/db/catalogConfig.ts` замените `gig077882-cmyk/caloriz` на реальные:

```ts
export const CATALOG_URL =
  'https://github.com/gig077882-cmyk/caloriz/releases/download/catalog-v1/caloriz-foods.sqlite';
```

`CATALOG_SHA256` уже выставлен под seed-сборку. **Если пересоберёте каталог с
полными источниками USDA+OFF** (`npm run build` в `tools/build-catalog`) — обновите
хэш значением, которое печатает build.ts, иначе проверка целостности отклонит файл.

## 3. Выложить файл как ассет релиза

Тег релиза — `catalog-v<версия>` (для CATALOG_VERSION=1 → `catalog-v1`),
имя ассета — ровно `caloriz-foods.sqlite`.

**Вариант А — через веб-интерфейс GitHub:**
Releases → Draft a new release → Tag `catalog-v1` → перетащить
`tools/build-catalog/out/caloriz-foods.sqlite` в Assets → Publish.

**Вариант Б — через `gh` CLI** (если установите `gh`):

```bash
gh release create catalog-v1 \
  tools/build-catalog/out/caloriz-foods.sqlite \
  --title "Каталог продуктов v1" \
  --notes "USDA FoodData Central (public domain) + Open Food Facts (ODbL)."
```

## 4. Проверить ссылку

```bash
curl -L -o /tmp/cat.sqlite "https://github.com/gig077882-cmyk/caloriz/releases/download/catalog-v1/caloriz-foods.sqlite"
sha256sum /tmp/cat.sqlite   # должен совпасть с CATALOG_SHA256
```

После этого в приложении: Профиль → Распознавание еды → «Скачать базу» скачает,
проверит sha256, подключит через ATTACH.

## Обновление каталога (новая версия)

1. Пересобрать: `cd tools/build-catalog && npm run build` (или `npm run build:seed`).
2. Поднять `CATALOG_VERSION` и `PRAGMA user_version` (в `tools/build-catalog/schema.ts`).
3. Обновить `CATALOG_URL` (новый тег `catalog-v2`) и `CATALOG_SHA256` в `catalogConfig.ts`.
4. Создать релиз `catalog-v2` с новым файлом.
5. Приложение увидит устаревшую версию, перекачает каталог — дневник пользователя не теряется.

## Лицензии (обязательно)

- **USDA FoodData Central** — public domain, без обязательств.
- **Open Food Facts** — ODbL, **обязательна атрибуция**. Показывается в приложении
  (`ATTRIBUTION` в `catalogConfig.ts`, экран каталога). Не удалять.
- Закрытые базы (health-diet.ru, dietadiary и пр.) **не парсим** — юридический риск.
