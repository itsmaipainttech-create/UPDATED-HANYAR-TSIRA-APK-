const AMR_NB_FRAME_SIZES = [13, 14, 16, 18, 20, 21, 27, 32, 6, 6, 6, 6, 1, 1, 1, 1];
const AMR_WB_FRAME_SIZES = [18, 24, 33, 37, 41, 47, 51, 59, 61, 6, 1, 1, 1, 1, 1, 1];

export function isLikelyAmrUrl(url: string | null | undefined): boolean {
  if (!url) return false;
  try {
    const parsed = new URL(url, window.location.origin);
    return /\.amr$/i.test(parsed.pathname);
  } catch {
    return /\.amr(\?|#|$)/i.test(url);
  }
}

export function hasAmrMagicHeader(bytes: Uint8Array): boolean {
  if (bytes.length < 6) return false;
  // "#!AMR\n" (0x23 0x21 0x41 0x4D 0x52 0x0A) or "#!AMR-WB\n"
  if (
    bytes[0] !== 0x23 ||
    bytes[1] !== 0x21 ||
    bytes[2] !== 0x41 ||
    bytes[3] !== 0x4d ||
    bytes[4] !== 0x52
  ) {
    return false;
  }
  if (bytes[5] === 0x0a) return true;
  return (
    bytes.length >= 9 &&
    bytes[5] === 0x2d &&
    bytes[6] === 0x57 &&
    bytes[7] === 0x42 &&
    bytes[8] === 0x0a
  );
}

export function estimateAmrDurationSeconds(bytes: Uint8Array): number {
  if (!hasAmrMagicHeader(bytes)) return 0;
  const isWb = bytes[5] === 0x2d;
  const sizes = isWb ? AMR_WB_FRAME_SIZES : AMR_NB_FRAME_SIZES;
  let off = isWb ? 9 : 6;
  let frames = 0;

  while (off < bytes.length) {
    const mode = (bytes[off] >> 3) & 0x0f;
    const frameSize = sizes[mode];
    if (!frameSize || off + frameSize > bytes.length) break;
    off += frameSize;
    frames += 1;
  }

  // Each AMR frame is strictly 20 ms (50 frames per second)
  return Math.round(frames * 0.02);
}

export function pcmToWavBlob(samples: Float32Array, sampleRate: number): Blob {
  const numSamples = samples.length;
  const dataBytes = numSamples * 2;
  const buffer = new ArrayBuffer(44 + dataBytes);
  const view = new DataView(buffer);

  const writeAscii = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i += 1) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeAscii(0, 'RIFF');
  view.setUint32(4, 36 + dataBytes, true);
  writeAscii(8, 'WAVE');
  writeAscii(12, 'fmt ');
  view.setUint32(16, 16, true); // PCM chunk size
  view.setUint16(20, 1, true); // Audio format = PCM
  view.setUint16(22, 1, true); // Channels = Mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true); // Byte rate = sampleRate * channels * bytesPerSample
  view.setUint16(32, 2, true); // Block align
  view.setUint16(34, 16, true); // Bits per sample
  writeAscii(36, 'data');
  view.setUint32(40, dataBytes, true);

  let offset = 44;
  for (let i = 0; i < numSamples; i += 1) {
    const s = Math.max(-1, Math.min(1, samples[i] || 0));
    view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7fff, true);
    offset += 2;
  }

  return new Blob([buffer], { type: 'audio/wav' });
}

export async function decodeAmrBytesToWavUrl(
  bytes: Uint8Array
): Promise<{ blobUrl: string; durationSec: number } | null> {
  if (!hasAmrMagicHeader(bytes)) return null;
  const { default: decodeAmr } = await import('@audio/decode-amr');
  const { channelData, sampleRate } = await decodeAmr(bytes);
  const samples = channelData?.[0];
  if (!samples || samples.length === 0 || !sampleRate) return null;
  const wavBlob = pcmToWavBlob(samples, sampleRate);
  return {
    blobUrl: URL.createObjectURL(wavBlob),
    durationSec: Math.round(samples.length / sampleRate),
  };
}

export async function decodeAmrBlobToWavUrl(blob: Blob): Promise<string | null> {
  try {
    const buf = await blob.arrayBuffer();
    const bytes = new Uint8Array(buf);
    if (!hasAmrMagicHeader(bytes)) return null;
    const res = await decodeAmrBytesToWavUrl(bytes);
    return res?.blobUrl || null;
  } catch {
    return null;
  }
}

export async function fetchAndDecodeAmrToWavUrl(
  candidates: string[],
  signal?: AbortSignal
): Promise<{ blobUrl: string; durationSec: number } | null> {
  for (const url of candidates) {
    if (!url || signal?.aborted) return null;
    try {
      const res = await fetch(url, {
        mode: 'cors',
        credentials: 'omit',
        cache: 'default',
        signal,
      });
      if (!res.ok) continue;

      const contentType = (res.headers.get('content-type') || '').toLowerCase();
      if (contentType.includes('text/html')) continue;

      const buf = await res.arrayBuffer();
      if (signal?.aborted) return null;
      const bytes = new Uint8Array(buf);
      if (!hasAmrMagicHeader(bytes)) continue;

      const decoded = await decodeAmrBytesToWavUrl(bytes);
      if (decoded) return decoded;
    } catch {
      if (signal?.aborted) return null;
      // Try next candidate
    }
  }
  return null;
}

export async function detectLocalMediaDuration(
  file: File,
  kind: 'audio' | 'video'
): Promise<number> {
  if (kind === 'audio' && /\.amr$/i.test(file.name)) {
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const secs = estimateAmrDurationSeconds(bytes);
      if (secs > 0) return secs;
    } catch {
      // Ignore probe error
    }
  }

  return new Promise<number>((resolve) => {
    const objUrl = URL.createObjectURL(file);
    const el = document.createElement(kind);
    let settled = false;

    const finish = (secs: number) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      el.removeAttribute('src');
      URL.revokeObjectURL(objUrl);
      resolve(Number.isFinite(secs) && secs > 0 ? Math.round(secs) : 0);
    };

    const timer = window.setTimeout(() => finish(0), 4000);
    el.preload = 'metadata';
    el.onloadedmetadata = () => finish(el.duration || 0);
    el.onerror = () => finish(0);
    el.src = objUrl;
  });
}
