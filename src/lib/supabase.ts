import { createClient } from '@supabase/supabase-js';
import * as tus from 'tus-js-client';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const supabasePublishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined;

export const isSupabaseConfigured = Boolean(supabaseUrl && supabasePublishableKey);

export const supabase = createClient(
  supabaseUrl || 'https://placeholder.invalid',
  supabasePublishableKey || 'placeholder-key',
  {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
      flowType: 'pkce',
      storageKey: 'hanyar_tsira_auth_session',
    },
  }
);

export type StorageBucketName =
  | 'avatars'
  | 'scholar-images'
  | 'audio-files'
  | 'video-files'
  | 'reel-videos'
  | 'reel-thumbnails'
  | 'chat-attachments'
  | 'homepage-banners';

export function formatDuration(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds || 0));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function formatCompactCount(value: number): string {
  const num = Number(value || 0);
  if (num >= 1_000_000) return `${(num / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
  if (num >= 1_000) return `${(num / 1_000).toFixed(1).replace(/\.0$/, '')}K`;
  return String(num);
}

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

export function isSafeHttpUrl(url: string | null | undefined): boolean {
  if (!url) return false;
  try {
    const parsed = new URL(url, window.location.origin);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

async function optimizeImageIfNeeded(file: File): Promise<File> {
  const compressible = ['image/jpeg', 'image/png', 'image/webp'];
  // Compress any camera/gallery image over 220 KB so photos upload 5x–10x faster on mobile data
  if (!compressible.includes(file.type) || file.size <= 220 * 1024) {
    return file;
  }
  try {
    let sourceWidth = 0;
    let sourceHeight = 0;
    let bitmap: ImageBitmap | null = null;
    let fallbackImg: HTMLImageElement | null = null;

    if (typeof createImageBitmap === 'function') {
      bitmap = await createImageBitmap(file);
      sourceWidth = bitmap.width;
      sourceHeight = bitmap.height;
    } else {
      const imgUrl = URL.createObjectURL(file);
      try {
        fallbackImg = await new Promise<HTMLImageElement>((resolve, reject) => {
          const el = new Image();
          el.onload = () => resolve(el);
          el.onerror = () => reject(new Error('Image decode failed'));
          el.src = imgUrl;
        });
        sourceWidth = fallbackImg.naturalWidth;
        sourceHeight = fallbackImg.naturalHeight;
      } finally {
        URL.revokeObjectURL(imgUrl);
      }
    }

    const maxDim = 1440;
    const scale = Math.min(1, maxDim / Math.max(sourceWidth || 1, sourceHeight || 1));
    const targetW = Math.max(1, Math.round(sourceWidth * scale));
    const targetH = Math.max(1, Math.round(sourceHeight * scale));

    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      bitmap?.close();
      return file;
    }

    if (bitmap) {
      ctx.drawImage(bitmap, 0, 0, targetW, targetH);
      bitmap.close();
    } else if (fallbackImg) {
      ctx.drawImage(fallbackImg, 0, 0, targetW, targetH);
    }

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), 'image/jpeg', 0.82)
    );
    if (!blob || blob.size >= file.size) return file;
    const baseName = file.name.replace(/\.[^.]+$/, '') || 'image';
    return new File([blob], `${baseName}.jpg`, { type: 'image/jpeg' });
  } catch {
    return file;
  }
}

const EXTENSION_MIME_MAP: Record<string, string> = {
  mp3: 'audio/mpeg',
  m4a: 'audio/mp4',
  aac: 'audio/aac',
  wav: 'audio/wav',
  ogg: 'audio/ogg',
  opus: 'audio/ogg',
  flac: 'audio/flac',
  amr: 'audio/amr',
  '3gp': 'audio/3gpp',
  webm: 'video/webm',
  mp4: 'video/mp4',
  m4v: 'video/mp4',
  mov: 'video/quicktime',
  mkv: 'video/x-matroska',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  gif: 'image/gif',
};

export function inferMediaMimeType(file: File): string {
  const rawType = (file.type || '').trim().toLowerCase();
  const ext = file.name.split('.').pop()?.toLowerCase() || '';
  if (rawType && rawType !== 'application/octet-stream') {
    if (rawType === 'audio/x-m4a' || rawType === 'audio/m4a') return 'audio/mp4';
    if (rawType === 'audio/mp3') return 'audio/mpeg';
    return rawType;
  }
  return EXTENSION_MIME_MAP[ext] || 'application/octet-stream';
}

function isSizeLimitErrorMessage(msg: string | undefined): boolean {
  const lower = (msg || '').toLowerCase();
  return (
    lower.includes('exceeded the maximum allowed size') ||
    lower.includes('413') ||
    lower.includes('payload too large')
  );
}

function isAuthErrorMessage(msg: string | undefined): boolean {
  const lower = (msg || '').toLowerCase();
  return (
    lower.includes('(401)') ||
    lower.includes('(403)') ||
    lower.includes('jwt') ||
    lower.includes('unauthorized') ||
    lower.includes('row-level security')
  );
}

function formatStorageError(rawMessage: string | undefined, fileSize: number): string {
  const msg = rawMessage || 'Upload failed';
  if (isSizeLimitErrorMessage(msg)) {
    return `File (${formatFileSize(fileSize)}) exceeded your Supabase project's Storage limit. Supabase Free Plan caps direct uploads at 50 MB per file (upload to Dropbox/Archive.org and paste link, or raise Storage limit on Pro).`;
  }
  if (isAuthErrorMessage(msg)) {
    return 'Session expired or upload permission denied. Please refresh or sign in again before uploading.';
  }
  return msg;
}

const TUS_THRESHOLD_BYTES = 35 * 1024 * 1024; // Fast single XHR up to 35MB; TUS resumable chunks above 35MB

async function uploadViaDirectXhr(
  bucket: StorageBucketName,
  path: string,
  file: File,
  mimeType: string,
  accessToken: string,
  onProgress?: (percent: number) => void
): Promise<string | null> {
  if (!supabaseUrl || !supabasePublishableKey) {
    return 'Supabase is not configured.';
  }

  const cleanBase = supabaseUrl.replace(/\/+$/, '');
  const encodedPath = path
    .split('/')
    .map((seg) => encodeURIComponent(seg))
    .join('/');
  const endpoint = `${cleanBase}/storage/v1/object/${encodeURIComponent(bucket)}/${encodedPath}`;

  return new Promise<string | null>((resolve) => {
    const xhr = new XMLHttpRequest();
    let lastPct = -1;

    xhr.open('POST', endpoint, true);
    xhr.timeout = 240_000;
    xhr.setRequestHeader('Authorization', `Bearer ${accessToken}`);
    xhr.setRequestHeader('apikey', supabasePublishableKey);
    xhr.setRequestHeader('x-upsert', 'true');
    xhr.setRequestHeader('cache-control', '3600');
    xhr.setRequestHeader('Content-Type', mimeType);

    xhr.upload.onprogress = (ev) => {
      if (!onProgress || !ev.lengthComputable || ev.total <= 0) return;
      const pct = Math.min(99, Math.round((ev.loaded / ev.total) * 100));
      if (pct !== lastPct) {
        lastPct = pct;
        onProgress(pct);
      }
    };

    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        onProgress?.(100);
        resolve(null);
        return;
      }
      let errMsg = `Upload failed (${xhr.status})`;
      try {
        const parsed = JSON.parse(xhr.responseText) as { message?: string; error?: string };
        if (parsed?.message || parsed?.error) {
          errMsg = `${parsed.message || parsed.error} (${xhr.status})`;
        }
      } catch {
        // Ignore invalid JSON response
      }
      resolve(errMsg);
    };

    xhr.onerror = () => {
      resolve('Network error while uploading file. Check your connection and try again.');
    };

    xhr.ontimeout = () => {
      resolve('Upload timed out on slow connection. Please retry or paste a Dropbox/Archive.org link.');
    };

    xhr.onabort = () => {
      resolve('Upload cancelled.');
    };

    xhr.send(file);
  });
}

async function uploadViaTusResumable(
  bucket: StorageBucketName,
  path: string,
  file: File,
  mimeType: string,
  accessToken: string,
  onProgress?: (percent: number) => void
): Promise<string | null> {
  if (!supabaseUrl || !supabasePublishableKey) {
    return 'Supabase is not configured.';
  }

  const cleanBase = supabaseUrl.replace(/\/+$/, '');
  const endpoint = cleanBase.includes('.supabase.co')
    ? `${cleanBase.replace('.supabase.co', '.storage.supabase.co')}/storage/v1/upload/resumable`
    : `${cleanBase}/storage/v1/upload/resumable`;

  return new Promise<string | null>((resolve) => {
    let lastPct = -1;
    const upload = new tus.Upload(file, {
      endpoint,
      retryDelays: [0, 1000, 3000],
      headers: {
        authorization: `Bearer ${accessToken}`,
        apikey: supabasePublishableKey,
        'x-upsert': 'true',
      },
      uploadDataDuringCreation: true,
      removeFingerprintOnSuccess: true,
      chunkSize: 6 * 1024 * 1024, // Required exact 6MB chunks by Supabase Storage
      metadata: {
        bucketName: bucket,
        objectName: path,
        contentType: mimeType,
        cacheControl: '3600',
      },
      onError: (err) => {
        resolve(err?.message || 'Resumable upload failed');
      },
      onProgress: (bytesUploaded, bytesTotal) => {
        if (onProgress && bytesTotal > 0) {
          const pct = Math.min(100, Math.round((bytesUploaded / bytesTotal) * 100));
          if (pct !== lastPct) {
            lastPct = pct;
            onProgress(pct);
          }
        }
      },
      onSuccess: () => {
        onProgress?.(100);
        resolve(null);
      },
    });

    upload.start();
  });
}

async function getFreshAccessToken(forceRefresh = false): Promise<string | null> {
  if (forceRefresh) {
    const { data } = await supabase.auth.refreshSession();
    return data.session?.access_token || null;
  }
  const { data: sessionData } = await supabase.auth.getSession();
  const session = sessionData.session;
  if (!session) return null;
  const nowSec = Math.floor(Date.now() / 1000);
  if (session.expires_at && session.expires_at - nowSec < 120) {
    const { data: refreshed } = await supabase.auth.refreshSession();
    return refreshed.session?.access_token || session.access_token;
  }
  return session.access_token;
}

export async function uploadStorageFile(
  bucket: StorageBucketName,
  path: string,
  file: File,
  options?: { onProgress?: (percent: number) => void }
): Promise<{ publicUrl: string | null; path: string; error: string | null }> {
  const preparedFile = await optimizeImageIfNeeded(file);
  const mimeType = inferMediaMimeType(preparedFile);

  const attemptUploadWithToken = async (token: string): Promise<string | null> => {
    let rawError: string | null = null;

    if (preparedFile.size > TUS_THRESHOLD_BYTES) {
      rawError = await uploadViaTusResumable(
        bucket,
        path,
        preparedFile,
        mimeType,
        token,
        options?.onProgress
      );
      if (!rawError) return null;
      if (isSizeLimitErrorMessage(rawError)) return rawError;
      // If TUS endpoint (.storage.supabase.co) failed for non-size reasons and file <= 50MB, fall back to direct XHR
      if (preparedFile.size <= 50 * 1024 * 1024) {
        rawError = await uploadViaDirectXhr(
          bucket,
          path,
          preparedFile,
          mimeType,
          token,
          options?.onProgress
        );
        if (!rawError) return null;
      }
      return rawError;
    }

    rawError = await uploadViaDirectXhr(
      bucket,
      path,
      preparedFile,
      mimeType,
      token,
      options?.onProgress
    );
    if (!rawError) return null;
    if (isSizeLimitErrorMessage(rawError) || isAuthErrorMessage(rawError)) return rawError;

    // Fallback to standard Supabase SDK upload if direct XHR failed transiently
    const { error: sdkErr } = await supabase.storage.from(bucket).upload(path, preparedFile, {
      cacheControl: '3600',
      upsert: true,
      contentType: mimeType,
    });
    if (!sdkErr) {
      options?.onProgress?.(100);
      return null;
    }
    return sdkErr.message || rawError;
  };

  let accessToken = await getFreshAccessToken(false);
  if (accessToken) {
    let uploadError = await attemptUploadWithToken(accessToken);
    if (uploadError && isAuthErrorMessage(uploadError)) {
      const refreshedToken = await getFreshAccessToken(true);
      if (refreshedToken) {
        accessToken = refreshedToken;
        uploadError = await attemptUploadWithToken(refreshedToken);
      }
    }

    if (uploadError) {
      return {
        publicUrl: null,
        path,
        error: formatStorageError(uploadError, preparedFile.size),
      };
    }

    if (bucket === 'chat-attachments') {
      return { publicUrl: path, path, error: null };
    }
    const { data: pub } = supabase.storage.from(bucket).getPublicUrl(path);
    return { publicUrl: pub.publicUrl, path, error: null };
  }

  options?.onProgress?.(15);
  const { data, error } = await supabase.storage.from(bucket).upload(path, preparedFile, {
    cacheControl: '3600',
    upsert: true,
    contentType: mimeType,
  });

  if (error || !data) {
    return {
      publicUrl: null,
      path,
      error: formatStorageError(error?.message, preparedFile.size),
    };
  }

  options?.onProgress?.(100);
  if (bucket === 'chat-attachments') {
    return { publicUrl: data.path, path: data.path, error: null };
  }

  const { data: pub } = supabase.storage.from(bucket).getPublicUrl(data.path);
  return { publicUrl: pub.publicUrl, path: data.path, error: null };
}

export async function deleteStorageFileByPublicUrl(
  bucket: StorageBucketName,
  publicUrl: string | null | undefined
): Promise<void> {
  if (!publicUrl || !supabaseUrl) return;
  try {
    const marker = `/storage/v1/object/public/${bucket}/`;
    const idx = publicUrl.indexOf(marker);
    if (idx === -1) return;
    const rawPath = publicUrl.slice(idx + marker.length).split('?')[0];
    if (!rawPath) return;
    const decodedPath = decodeURIComponent(rawPath);
    await supabase.storage.from(bucket).remove([decodedPath]);
  } catch {
    // Best-effort storage cleanup; never block DB deletion
  }
}
