// Фото-распознавание блюд (VLM). Модель LFM2.5-VL-1.6B (4-бит) через react-native-executorch.
// На вход — локальный uri картинки, на выход — русский текст со списком блюд/граммовкой,
// который дальше скармливается обычному parseFood (каталог + рецепты).
//
// Модель тяжёлая: грузим лениво при первом распознавании и держим singleton,
// чтобы не перезагружать .pte между снимками. unloadVision() освобождает RAM.
import { getExecutorch } from './runtime';
import { VISION_MODEL, VISION_PROMPT, VISION_NO_FOOD } from './aiConfig';

// Тип LLMModule берём из пакета лениво, поэтому здесь — структурный минимум.
interface LLMInstance {
  generate(messages: { role: string; content: string; mediaPath?: string }[]): Promise<string>;
  delete(): void;
}

let instance: LLMInstance | null = null;
let loading: Promise<LLMInstance | null> | null = null;

export type VisionLoadState = 'idle' | 'loading' | 'ready' | 'unavailable' | 'error';

let state: VisionLoadState = 'idle';
export function getVisionState(): VisionLoadState {
  return state;
}

// Загрузить модель (идемпотентно). onProgress: 0..1 во время скачивания .pte.
export async function loadVision(onProgress?: (p: number) => void): Promise<boolean> {
  if (instance) return true;
  if (loading) return (await loading) !== null;

  loading = (async () => {
    const mod = await getExecutorch();
    if (!mod) {
      state = 'unavailable';
      return null;
    }
    try {
      state = 'loading';
      // Передаём готовый пресет из реестра целиком: в нём capabilities:['vision']
      // и generationConfig — без них generate() не включит vision-режим.
      const llm = (await mod.LLMModule.fromModelName(
        mod.LFM2_5_VL_1_6B_QUANTIZED,
        (p: number) => onProgress?.(p)
      )) as unknown as LLMInstance;
      instance = llm;
      state = 'ready';
      return llm;
    } catch {
      state = 'error';
      return null;
    } finally {
      loading = null;
    }
  })();

  return (await loading) !== null;
}

// Распознать блюда на фото. Возвращает русский текст для parseFood, либо null если еды нет.
export async function recognizeDish(
  imageUri: string,
  onProgress?: (p: number) => void
): Promise<string | null> {
  const ok = await loadVision(onProgress);
  if (!ok || !instance) return null;

  // mediaPath ждёт локальный путь; убираем схему file:// (контроллер нормализует, но так надёжнее).
  const mediaPath = imageUri.replace(/^file:\/\//, '');
  const raw = await instance.generate([
    { role: 'user', content: VISION_PROMPT, mediaPath },
  ]);

  const text = raw.trim();
  if (!text || text.toLowerCase().includes(VISION_NO_FOOD)) return null;
  return text;
}

// Освободить модель из памяти (например, при закрытии ассистента).
export function unloadVision(): void {
  if (instance) {
    try {
      instance.delete();
    } catch {
      /* модель могла уже выгрузиться */
    }
    instance = null;
  }
  state = 'idle';
}

// Доступно ли распознавание на этом устройстве/сборке (для UI-гейтинга).
export { isAiAvailable } from './runtime';
