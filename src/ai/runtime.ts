// Единая точка доступа к react-native-executorch с жёстким гейтингом.
//
// Почему так: пакет тянет нативные модули, которых нет в Expo Go. Чтобы приложение
// продолжало запускаться в Expo Go (и в вебе), мы НИКОГДА не импортируем executorch
// статически — только динамическим import() внутри уже проверенной ветки. Проверка —
// флаг isAvailable из самого пакета (false, если нативные либы не загрузились).

let initialized = false;
let availability: boolean | null = null;

// Тип модуля executorch (только то, что используем). Избегаем статического импорта типов
// значений — берём через ReturnType динамического импорта.
type ExecutorchModule = typeof import('react-native-executorch');

// Кэш загруженного модуля, чтобы не импортировать повторно.
let modPromise: Promise<ExecutorchModule> | null = null;

async function loadModule(): Promise<ExecutorchModule | null> {
  try {
    if (!modPromise) {
      modPromise = import('react-native-executorch');
    }
    return await modPromise;
  } catch {
    return null;
  }
}

// Доступен ли локальный ИИ на этом устройстве/сборке.
// В Expo Go нативной части нет → false. Результат кэшируется.
export async function isAiAvailable(): Promise<boolean> {
  if (availability !== null) return availability;
  const mod = await loadModule();
  availability = !!mod && mod.isAvailable === true;
  return availability;
}

// Ленивая инициализация ресурс-фетчера (требование v0.8 перед использованием моделей).
async function ensureInit(mod: ExecutorchModule): Promise<void> {
  if (initialized) return;
  // Адаптер для Expo — отдельный пакет.
  const { ExpoResourceFetcher } = await import(
    'react-native-executorch-expo-resource-fetcher'
  );
  mod.initExecutorch({ resourceFetcher: ExpoResourceFetcher });
  initialized = true;
}

// Получить готовый к работе модуль executorch или null, если ИИ недоступен.
export async function getExecutorch(): Promise<ExecutorchModule | null> {
  if (!(await isAiAvailable())) return null;
  const mod = await loadModule();
  if (!mod) return null;
  await ensureInit(mod);
  return mod;
}
