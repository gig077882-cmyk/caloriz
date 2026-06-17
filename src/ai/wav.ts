// Минимальный декодер WAV (PCM) → Float32 моно 16 кГц для Whisper.
// Поддерживаем 16-бит целочисленный PCM и 32-бит float PCM (fmt code 1 и 3).
// Многоканальный звук сводим в моно усреднением. Без ресемплинга: пишем сразу в 16 кГц
// (см. опции записи в voice.ts), поэтому здесь только распаковка сэмплов.

function readAscii(view: DataView, offset: number, len: number): string {
  let s = '';
  for (let i = 0; i < len; i++) s += String.fromCharCode(view.getUint8(offset + i));
  return s;
}

export interface DecodedWav {
  samples: Float32Array; // моно, [-1, 1]
  sampleRate: number;
  channels: number;
}

// Разобрать WAV из ArrayBuffer. Бросает, если формат не PCM/не WAV.
export function decodeWav(buffer: ArrayBuffer): DecodedWav {
  const view = new DataView(buffer);
  if (readAscii(view, 0, 4) !== 'RIFF' || readAscii(view, 8, 4) !== 'WAVE') {
    throw new Error('Не WAV-файл');
  }

  let offset = 12;
  let fmtCode = 1;
  let channels = 1;
  let sampleRate = 16000;
  let bitsPerSample = 16;
  let dataOffset = -1;
  let dataLength = 0;

  // Идём по чанкам, ищем fmt и data.
  while (offset + 8 <= view.byteLength) {
    const id = readAscii(view, offset, 4);
    const size = view.getUint32(offset + 4, true);
    const body = offset + 8;

    if (id === 'fmt ') {
      fmtCode = view.getUint16(body, true);
      channels = view.getUint16(body + 2, true);
      sampleRate = view.getUint32(body + 4, true);
      bitsPerSample = view.getUint16(body + 14, true);
    } else if (id === 'data') {
      dataOffset = body;
      dataLength = size;
    }
    // Чанки выровнены по 2 байта.
    offset = body + size + (size % 2);
    if (dataOffset >= 0 && fmtCode !== 0) {
      // Если data найден после fmt — можно прекращать (обычный порядок).
      if (id === 'data') break;
    }
  }

  if (dataOffset < 0) throw new Error('В WAV нет data-чанка');

  // Защита от обрезанного размера.
  const available = view.byteLength - dataOffset;
  const usable = Math.min(dataLength, available);

  const bytesPerSample = bitsPerSample / 8;
  const frameCount = Math.floor(usable / (bytesPerSample * channels));
  const out = new Float32Array(frameCount);

  if (fmtCode === 3 && bitsPerSample === 32) {
    // 32-bit float PCM
    for (let i = 0; i < frameCount; i++) {
      let sum = 0;
      for (let c = 0; c < channels; c++) {
        sum += view.getFloat32(dataOffset + (i * channels + c) * 4, true);
      }
      out[i] = sum / channels;
    }
  } else if (fmtCode === 1 && bitsPerSample === 16) {
    // 16-bit int PCM
    for (let i = 0; i < frameCount; i++) {
      let sum = 0;
      for (let c = 0; c < channels; c++) {
        sum += view.getInt16(dataOffset + (i * channels + c) * 2, true) / 32768;
      }
      out[i] = sum / channels;
    }
  } else if (fmtCode === 1 && bitsPerSample === 8) {
    // 8-bit unsigned PCM
    for (let i = 0; i < frameCount; i++) {
      let sum = 0;
      for (let c = 0; c < channels; c++) {
        sum += (view.getUint8(dataOffset + i * channels + c) - 128) / 128;
      }
      out[i] = sum / channels;
    }
  } else {
    throw new Error(`Неподдерживаемый PCM: fmt=${fmtCode}, bits=${bitsPerSample}`);
  }

  return { samples: out, sampleRate, channels };
}
