// Голос → текст (офлайн). Whisper-tiny multilingual через react-native-executorch.
// Запись делает вызывающий (expo-audio, опции WAV_RECORDING_OPTIONS ниже), а сюда
// передаётся uri готового WAV-файла. Мы декодируем его в Float32 16кГц и транскрибируем.
// Результат — русский текст, который дальше идёт в parseFood.
import { File } from 'expo-file-system';
import { decodeWav } from './wav';
import { getExecutorch } from './runtime';
import { STT_LANGUAGE, STT_SAMPLE_RATE } from './aiConfig';

// Опции записи для expo-audio: WAV PCM, моно, 16 кГц — то, что ждёт Whisper.
// На iOS LINEARPCM даёт честный WAV; на Android формат фрагильный — декодер терпим
// к 16-бит/float, но если устройство отдаёт сжатый контейнер, транскрипция упадёт
// в catch и UI предложит ввести текст вручную.
export const WAV_RECORDING_OPTIONS = {
  extension: '.wav',
  sampleRate: STT_SAMPLE_RATE,
  numberOfChannels: 1,
  bitRate: 128000,
  android: {
    outputFormat: 'default',
    audioEncoder: 'default',
  },
  ios: {
    outputFormat: 'lpcm',
    audioQuality: 0x40, // AudioQuality.MEDIUM
    linearPCMBitDepth: 16,
    linearPCMIsBigEndian: false,
    linearPCMIsFloat: false,
  },
  web: {
    mimeType: 'audio/webm',
    bitsPerSecond: 128000,
  },
} as const;

interface STTInstance {
  transcribe(waveform: Float32Array, options?: { language?: string }): Promise<{ text: string }>;
  delete(): void;
}

let instance: STTInstance | null = null;
let loading: Promise<STTInstance | null> | null = null;

export type VoiceLoadState = 'idle' | 'loading' | 'ready' | 'unavailable' | 'error';
let state: VoiceLoadState = 'idle';
export function getVoiceState(): VoiceLoadState {
  return state;
}

// Загрузить Whisper-tiny (идемпотентно). onProgress — прогресс скачивания .pte.
export async function loadVoice(onProgress?: (p: number) => void): Promise<boolean> {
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
      // Multilingual tiny — поддерживает русский (whisper-tiny, не .en).
      // Пресет уже несёт isMultilingual:true и корректные modelSource/tokenizerSource.
      const stt = (await mod.SpeechToTextModule.fromModelName(
        mod.WHISPER_TINY,
        undefined,
        (p: number) => onProgress?.(p)
      )) as unknown as STTInstance;
      instance = stt;
      state = 'ready';
      return stt;
    } catch {
      state = 'error';
      return null;
    } finally {
      loading = null;
    }
  })();

  return (await loading) !== null;
}

// Считать WAV-файл записи в Float32 16кГц.
async function readWaveform(uri: string): Promise<Float32Array> {
  const file = new File(uri);
  const bytes = await file.bytes(); // Uint8Array
  const buf = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
  const decoded = decodeWav(buf as ArrayBuffer);
  return decoded.samples;
}

// Транскрибировать записанный WAV в русский текст. null — если ИИ недоступен/ошибка.
export async function transcribeAudio(
  uri: string,
  onProgress?: (p: number) => void
): Promise<string | null> {
  const ok = await loadVoice(onProgress);
  if (!ok || !instance) return null;
  try {
    const waveform = await readWaveform(uri);
    if (waveform.length === 0) return null;
    const res = await instance.transcribe(waveform, { language: STT_LANGUAGE });
    const text = (res?.text ?? '').trim();
    return text.length > 0 ? text : null;
  } catch {
    return null;
  }
}

export function unloadVoice(): void {
  if (instance) {
    try {
      instance.delete();
    } catch {
      /* уже выгружено */
    }
    instance = null;
  }
  state = 'idle';
}

export { isAiAvailable } from './runtime';
