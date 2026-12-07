const MAX_MEDIA_BYTES = 1_048_576;
const MAX_IMAGE_EDGE = 1280;
const FALLBACK_IMAGE_EDGE = 960;
const SPEECH_SAMPLE_RATE = 16_000;

interface DecodedImage {
  width: number;
  height: number;
  draw: (ctx: CanvasRenderingContext2D, width: number, height: number) => void;
  cleanup: () => void;
}

async function decodeImage(file: File): Promise<DecodedImage | null> {
  if (typeof createImageBitmap === 'function') {
    try {
      const bitmap = await createImageBitmap(file);
      return {
        width: bitmap.width,
        height: bitmap.height,
        draw: (ctx, w, h) => ctx.drawImage(bitmap, 0, 0, w, h),
        cleanup: () => bitmap.close(),
      };
    } catch {
      // Fall back to HTMLImageElement below.
    }
  }

  return new Promise(resolve => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      resolve({
        width: img.naturalWidth || img.width,
        height: img.naturalHeight || img.height,
        draw: (ctx, w, h) => ctx.drawImage(img, 0, 0, w, h),
        cleanup: () => URL.revokeObjectURL(objectUrl),
      });
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(null);
    };
    img.src = objectUrl;
  });
}

function encodeCanvasBlob(canvas: HTMLCanvasElement, mimeType: string, quality: number): Promise<Blob | null> {
  return new Promise(resolve => {
    canvas.toBlob(blob => resolve(blob), mimeType, quality);
  });
}

function replaceExtension(filename: string, nextExt: string): string {
  const base = filename.replace(/\.[^.]+$/, '') || 'media';
  return `${base}.${nextExt}`;
}

export async function compressImageFile(file: File): Promise<File> {
  if (file.type === 'image/gif' || typeof document === 'undefined') {
    return file;
  }

  const decoded = await decodeImage(file);
  if (!decoded || decoded.width <= 0 || decoded.height <= 0) {
    return file;
  }

  try {
    const targetBytes = Math.min(880_000, Math.round(file.size * 0.45));
    const qualities = [0.68, 0.54, 0.42];
    const edges = [MAX_IMAGE_EDGE, FALLBACK_IMAGE_EDGE];
    let bestBlob: Blob | null = null;
    let bestMime = 'image/webp';

    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) return file;

    for (const edge of edges) {
      const scale = Math.min(1, edge / Math.max(decoded.width, decoded.height));
      const targetWidth = Math.max(1, Math.round(decoded.width * scale));
      const targetHeight = Math.max(1, Math.round(decoded.height * scale));
      canvas.width = targetWidth;
      canvas.height = targetHeight;
      ctx.clearRect(0, 0, targetWidth, targetHeight);
      decoded.draw(ctx, targetWidth, targetHeight);

      for (const quality of qualities) {
        let blob = await encodeCanvasBlob(canvas, 'image/webp', quality);
        let mime = 'image/webp';
        if (!blob || blob.type !== 'image/webp') {
          blob = await encodeCanvasBlob(canvas, 'image/jpeg', quality);
          mime = 'image/jpeg';
        }
        if (blob && (!bestBlob || blob.size < bestBlob.size)) {
          bestBlob = blob;
          bestMime = mime;
        }
        if (blob && blob.size <= targetBytes && blob.size <= MAX_MEDIA_BYTES) {
          break;
        }
      }
      if (bestBlob && bestBlob.size <= targetBytes && bestBlob.size <= MAX_MEDIA_BYTES) {
        break;
      }
    }

    if (!bestBlob) return file;
    if (bestBlob.size >= file.size && file.size <= MAX_MEDIA_BYTES) {
      return file;
    }

    const ext = bestMime === 'image/webp' ? 'webp' : 'jpg';
    return new File([bestBlob], replaceExtension(file.name, ext), { type: bestMime });
  } finally {
    decoded.cleanup();
  }
}

function encodeMono8BitWav(samples: Float32Array, sampleRate: number): Blob {
  const numSamples = samples.length;
  const buffer = new ArrayBuffer(44 + numSamples);
  const view = new DataView(buffer);

  const writeStr = (offset: number, value: string) => {
    for (let i = 0; i < value.length; i += 1) {
      view.setUint8(offset + i, value.charCodeAt(i));
    }
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + numSamples, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true); // PCM
  view.setUint16(20, 1, true); // linear PCM
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate, true); // byte rate (8-bit mono)
  view.setUint16(32, 1, true); // block align
  view.setUint16(34, 8, true); // 8 bits per sample
  writeStr(36, 'data');
  view.setUint32(40, numSamples, true);

  let peak = 0;
  for (let i = 0; i < numSamples; i += 1) {
    const abs = Math.abs(samples[i]);
    if (abs > peak) peak = abs;
  }
  const gain = peak > 0.05 && peak < 0.9 ? Math.min(3.5, 0.9 / peak) : 1;

  for (let i = 0; i < numSamples; i += 1) {
    const clamped = Math.max(-1, Math.min(1, samples[i] * gain));
    view.setUint8(44 + i, Math.round((clamped * 0.5 + 0.5) * 255));
  }

  return new Blob([buffer], { type: 'audio/wav' });
}

export async function compressAudioFile(file: File): Promise<File> {
  if (typeof window === 'undefined') return file;
  const AudioCtx =
    window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx || typeof OfflineAudioContext === 'undefined') {
    return file;
  }

  let audioCtx: AudioContext | null = null;
  try {
    audioCtx = new AudioCtx();
    const arrayBuf = await file.arrayBuffer();
    const decoded = await audioCtx.decodeAudioData(arrayBuf.slice(0));
    const frameCount = Math.max(1, Math.ceil(decoded.duration * SPEECH_SAMPLE_RATE));
    const offline = new OfflineAudioContext(1, frameCount, SPEECH_SAMPLE_RATE);
    const source = offline.createBufferSource();
    source.buffer = decoded;
    source.connect(offline.destination);
    source.start(0);
    const rendered = await offline.startRendering();
    const mono = rendered.getChannelData(0);

    const threshold = 0.008;
    const padSamples = Math.round(SPEECH_SAMPLE_RATE * 0.12);
    let start = 0;
    let end = mono.length - 1;
    while (start < end && Math.abs(mono[start]) < threshold) start += 1;
    while (end > start && Math.abs(mono[end]) < threshold) end -= 1;

    const trimmedStart = Math.max(0, start - padSamples);
    const trimmedEnd = Math.min(mono.length, end + padSamples);
    const sliced = trimmedEnd > trimmedStart ? mono.subarray(trimmedStart, trimmedEnd) : mono;

    const wavBlob = encodeMono8BitWav(sliced, SPEECH_SAMPLE_RATE);
    if (wavBlob.size < file.size * 0.65 && wavBlob.size <= MAX_MEDIA_BYTES) {
      return new File([wavBlob], replaceExtension(file.name, 'wav'), { type: 'audio/wav' });
    }
    return file;
  } catch {
    return file;
  } finally {
    if (audioCtx) {
      void audioCtx.close().catch(() => {});
    }
  }
}

export async function compressMediaForUpload(file: File): Promise<File> {
  if (file.type.startsWith('image/')) {
    return compressImageFile(file);
  }
  if (file.type.startsWith('audio/')) {
    return compressAudioFile(file);
  }
  return file;
}
