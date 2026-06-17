# Включение локального ИИ (голос/фото) — после dev build

Код голоса и фото уже в проекте (`src/ai/*`), но **работает только в dev build**.
В Expo Go `isAiAvailable()` возвращает `false`, и кнопки 📷/🎤 показывают мягкую заглушку —
приложение продолжает работать (текстовый ввод + каталог).

## Что уже сделано (Фаза C/D, код)

- `src/ai/runtime.ts` — единственная точка, где грузится `react-native-executorch`
  (динамический `import()`, гейт по `isAvailable`). Статического импорта нет → Expo Go жив.
- `src/ai/vision.ts` — VLM **LFM2.5-VL-1.6B (4-бит)**: фото → русский список блюд → `parseFood`.
- `src/ai/voice.ts` + `src/ai/wav.ts` — **Whisper-tiny multilingual**: запись WAV → Float32 16кГц → текст.
- `AssistantScreen` — кнопки камеры/микрофона, прогресс скачивания модели, фолбэк-подсказки.
- `app.json` — разрешения камеры/микрофона (`expo-image-picker`, `expo-audio`).

## Стек ИИ (проверено по установленной версии)

- `react-native-executorch` **0.9.1** + `react-native-executorch-expo-resource-fetcher` **0.9.1**.
- Голос: пресет `WHISPER_TINY` (multilingual, `isMultilingual:true` уже в пресете).
- Фото: пресет `LFM2_5_VL_1_6B_QUANTIZED` (`capabilities:['vision']`, generationConfig — в пресете).
- `runtime.ts` инициализирует через `initExecutorch({ resourceFetcher: ExpoResourceFetcher })`.
- Config-plugin executorch **не нужен** — нативные либы подхватываются автолинком при prebuild.

## Шаги для запуска (Фаза B — необратимо уводит с Expo Go)

1. ✅ New Architecture уже включён в `app.json` (`"newArchEnabled": true`).
2. ✅ Конфиг EAS (`eas.json`) готов: профиль `preview` → APK, `development` → dev-client APK.
3. **Сборка APK через EAS Cloud** (на этой Windows-машине нет Java/Android SDK,
   локальный `expo run:android` невозможен):
   - `npx eas login` — вход в аккаунт Expo (интерактивно, делает пользователь).
   - `npx eas build -p android --profile development` — dev-client APK для проверки ИИ.
   - `npx eas build -p android --profile preview` — обычный APK для раздачи.
   - Бесплатный тариф EAS: сборки в очереди, но бесплатно. APK — по ссылке из вывода.
4. Альтернатива (локально, нужен Android Studio + JDK 17 + Android SDK):
   - `npx expo prebuild -p android` → появится `/android` (в .gitignore).
   - `npx expo run:android` (нужен подключённый девайс/эмулятор).
5. Запустить APK — `isAiAvailable()` станет `true`, модели скачаются при первом тапе.

## Размеры моделей (качаются на устройство при первом использовании)

- Whisper-tiny (multilingual): ~75 МБ.
- LFM2.5-VL-1.6B (4-бит, 8da4w): ~700 МБ–1 ГБ, RAM при инференсе ~1.5–2.5 ГБ.

## Известные ограничения (проверить на устройстве)

- **Android WAV.** `expo-audio` на Android не всегда отдаёт чистый PCM-WAV. Декодер
  `wav.ts` терпим к 16-бит/float/8-бит, но если устройство пишет сжатый контейнер —
  транскрипция вернёт `null`, и UI предложит ввести текст. Возможное решение —
  `@siteed/expo-audio-studio` с `outputFormat: 'wav'`.
- **Граммовка с фото** — всегда оценка (физический предел монокамеры). Пользователь
  правит вес вручную в карточке результата.
- **VLM и русская кухня** — качество зависит от модели; промпт просит формат
  «<кол-во> <ед.> <название>», который понимает наш парсер.
