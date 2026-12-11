import { decodeAmrBlobToWavUrl } from './amrAudio';
import type { AudioItem } from '../types/database';

const OFFLINE_AUDIO_CACHE_NAME = 'hanyar-tsira-offline-audio-v1';
const OFFLINE_AUDIO_META_KEY = 'ht_offline_audios_v1';
const AUTO_SAVE_OFFLINE_KEY = 'ht_auto_save_offline_audio';
const AUDIO_RESUME_KEY = 'ht_audio_resume_v1';

export interface OfflineAudioEntry {
  audio: AudioItem;
  savedAt: string;
  byteSize: number;
}

export function extractCleanUrlString(raw: string | null | undefined): string {
  if (!raw) return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';
  // Handle share-sheet text copied from mobile apps (e.g. "Check out file.mp3 https://www.dropbox.com/...")
  const match = trimmed.match(/https?:\/\/[^\s<>"']+/i);
  if (match?.[0]) {
    return match[0].replace(/[),.;]+$/, '');
  }
  return trimmed;
}

function parseUrlSafe(raw: string | null | undefined): URL | null {
  const clean = extractCleanUrlString(raw);
  if (!clean) return null;
  try {
    return new URL(clean);
  } catch {
    if (!/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(clean) && !clean.startsWith('/')) {
      try {
        return new URL(`https://${clean}`);
      } catch {
        return null;
      }
    }
    try {
      return new URL(clean, window.location.origin);
    } catch {
      return null;
    }
  }
}

export function detectUnplayableShareLink(raw: string | null | undefined): string | null {
  const parsed = parseUrlSafe(raw);
  if (!parsed) return null;
  const host = parsed.hostname.toLowerCase();
  const path = parsed.pathname.toLowerCase();

  if (host === 'dropbox.com' || host.endsWith('.dropbox.com')) {
    if (path.startsWith('/scl/fo/') || path.startsWith('/sh/')) {
      return 'This is a Dropbox folder link. Open the folder, select the individual audio/video file, and paste that file link.';
    }
    if (path === '/home' || path.startsWith('/home/')) {
      return 'Please use Dropbox Share -> Copy Link on the file instead of copying the browser address bar.';
    }
  }
  return null;
}

export function getMediaUrlCandidates(raw: string | null | undefined): string[] {
  const clean = extractCleanUrlString(raw);
  if (!clean) return [];
  const parsed = parseUrlSafe(clean);
  if (!parsed) return [clean];

  const host = parsed.hostname.toLowerCase();
  const candidates: string[] = [];
  const add = (u: string) => {
    if (u && !candidates.includes(u)) candidates.push(u);
  };

  if (
    host === 'dropbox.com' ||
    host.endsWith('.dropbox.com') ||
    host.endsWith('dropboxusercontent.com')
  ) {
    // 1. Direct Dropbox CDN host (skips www.dropbox.com HTML interstitials and 302 hops)
    const cdnUrl = new URL(parsed.href);
    cdnUrl.hostname = 'dl.dropboxusercontent.com';
    cdnUrl.searchParams.delete('dl');
    cdnUrl.searchParams.delete('raw');
    add(cdnUrl.href);

    // 2. Direct CDN with raw=1
    const cdnRaw = new URL(cdnUrl.href);
    cdnRaw.searchParams.set('raw', '1');
    add(cdnRaw.href);

    // 3. www.dropbox.com with raw=1 (preserves rlkey and st tokens)
    const wwwRaw = new URL(parsed.href);
    wwwRaw.hostname = 'www.dropbox.com';
    wwwRaw.searchParams.delete('dl');
    wwwRaw.searchParams.set('raw', '1');
    add(wwwRaw.href);

    // 4. www.dropbox.com with dl=1 (forces direct binary stream when raw=1 serves preview HTML)
    const wwwDl = new URL(parsed.href);
    wwwDl.hostname = 'www.dropbox.com';
    wwwDl.searchParams.delete('raw');
    wwwDl.searchParams.set('dl', '1');
    add(wwwDl.href);

    return candidates;
  }

  if (host === 'drive.google.com' || host === 'drive.usercontent.google.com') {
    const fileMatch = parsed.pathname.match(/\/file\/d\/([A-Za-z0-9_-]+)/);
    const id = fileMatch?.[1] || parsed.searchParams.get('id');
    if (id) {
      add(`https://drive.usercontent.google.com/download?id=${id}&export=download&confirm=t`);
      add(`https://drive.google.com/uc?export=download&id=${id}`);
      add(`https://drive.google.com/uc?export=open&id=${id}`);
    }
  }

  add(parsed.href);
  return candidates;
}

export function normalizeMediaUrl(raw: string | null | undefined): string {
  const candidates = getMediaUrlCandidates(raw);
  if (candidates.length > 0) return candidates[0];
  const clean = extractCleanUrlString(raw);
  if (!clean) return '';
  try {
    return encodeURI(clean);
  } catch {
    return clean;
  }
}

export function isAutoOfflineEnabled(): boolean {
  try {
    return localStorage.getItem(AUTO_SAVE_OFFLINE_KEY) === '1';
  } catch {
    return false;
  }
}

export function setAutoOfflineEnabled(enabled: boolean): void {
  try {
    localStorage.setItem(AUTO_SAVE_OFFLINE_KEY, enabled ? '1' : '0');
  } catch {
    // Ignore storage quota errors
  }
}

interface AudioResumeMap {
  [audioId: string]: { pos: number; ts: number };
}

function readResumeMap(): AudioResumeMap {
  try {
    const raw = localStorage.getItem(AUDIO_RESUME_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as AudioResumeMap;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function getAudioPlaybackPosition(audioId: string): number {
  const entry = readResumeMap()[audioId];
  if (!entry || typeof entry.pos !== 'number' || !Number.isFinite(entry.pos)) return 0;
  return entry.pos >= 4 ? entry.pos : 0;
}

export function saveAudioPlaybackPosition(
  audioId: string,
  seconds: number,
  durationSeconds: number
): void {
  if (!audioId || !Number.isFinite(seconds)) return;
  try {
    const map = readResumeMap();
    const nearEnd = durationSeconds > 15 && seconds >= durationSeconds - 8;
    if (seconds < 4 || nearEnd) {
      delete map[audioId];
    } else {
      map[audioId] = { pos: Math.floor(seconds), ts: Date.now() };
      const keys = Object.keys(map);
      if (keys.length > 80) {
        keys
          .sort((a, b) => (map[a]?.ts || 0) - (map[b]?.ts || 0))
          .slice(0, keys.length - 80)
          .forEach((k) => delete map[k]);
      }
    }
    localStorage.setItem(AUDIO_RESUME_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage quota errors
  }
}

export function clearAudioPlaybackPosition(audioId: string): void {
  try {
    const map = readResumeMap();
    if (audioId in map) {
      delete map[audioId];
      localStorage.setItem(AUDIO_RESUME_KEY, JSON.stringify(map));
    }
  } catch {
    // Ignore storage error
  }
}

function readOfflineMetaMap(): Record<string, OfflineAudioEntry> {
  try {
    const raw = localStorage.getItem(OFFLINE_AUDIO_META_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, OfflineAudioEntry>;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function writeOfflineMetaMap(map: Record<string, OfflineAudioEntry>): void {
  try {
    localStorage.setItem(OFFLINE_AUDIO_META_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage quota errors
  }
}

export function getSavedOfflineAudios(): OfflineAudioEntry[] {
  const map = readOfflineMetaMap();
  return Object.values(map).sort(
    (a, b) => new Date(b.savedAt).getTime() - new Date(a.savedAt).getTime()
  );
}

export function getSavedOfflineAudioIds(): Set<string> {
  const map = readOfflineMetaMap();
  return new Set(Object.keys(map));
}

export function isAudioSavedOffline(audioId: string): boolean {
  const map = readOfflineMetaMap();
  return Boolean(map[audioId]);
}

export function getTotalOfflineBytes(): number {
  return getSavedOfflineAudios().reduce((sum, entry) => sum + (entry.byteSize || 0), 0);
}

export async function cacheAudioOffline(
  audio: AudioItem
): Promise<{ ok: boolean; reason?: string; entry?: OfflineAudioEntry }> {
  if (typeof window === 'undefined' || !('caches' in window)) {
    return { ok: false, reason: 'Offline storage is not supported on this browser.' };
  }

  const invalidReason = detectUnplayableShareLink(audio.audio_url);
  if (invalidReason) {
    return { ok: false, reason: invalidReason };
  }

  const candidates = getMediaUrlCandidates(audio.audio_url);
  const normalizedUrl = candidates[0] || normalizeMediaUrl(audio.audio_url);
  if (!normalizedUrl) {
    return { ok: false, reason: 'Invalid audio URL.' };
  }

  try {
    const cache = await caches.open(OFFLINE_AUDIO_CACHE_NAME);
    const existing =
      (await cache.match(normalizedUrl)) || (await cache.match(audio.audio_url));
    if (existing) {
      const existingBlob = await existing.clone().blob();
      const entry: OfflineAudioEntry = {
        audio,
        savedAt: readOfflineMetaMap()[audio.id]?.savedAt || new Date().toISOString(),
        byteSize: existingBlob.size || audio.file_size_bytes || 0,
      };
      const map = readOfflineMetaMap();
      map[audio.id] = entry;
      writeOfflineMetaMap(map);
      return { ok: true, entry };
    }

    let lastStatus = 0;
    for (const candidate of candidates) {
      try {
        const response = await fetch(candidate, {
          mode: 'cors',
          credentials: 'omit',
          cache: 'default',
        });
        lastStatus = response.status;
        if (!response.ok) continue;

        const contentType = (response.headers.get('content-type') || '').toLowerCase();
        if (contentType.includes('text/html')) continue;

        const blob = await response.clone().blob();
        if (!blob.size) continue;

        await cache.put(normalizedUrl, response);

        const entry: OfflineAudioEntry = {
          audio,
          savedAt: new Date().toISOString(),
          byteSize: blob.size || audio.file_size_bytes || 0,
        };
        const map = readOfflineMetaMap();
        map[audio.id] = entry;
        writeOfflineMetaMap(map);

        return { ok: true, entry };
      } catch {
        // Try next candidate
      }
    }

    return {
      ok: false,
      reason: lastStatus ? `Download failed (${lastStatus}).` : 'Could not cache audio offline.',
    };
  } catch (err) {
    return {
      ok: false,
      reason:
        err instanceof Error
          ? err.message
          : 'Could not save audio offline (source server blocked offline caching).',
    };
  }
}

export async function getOfflineAudioObjectUrl(audioUrl: string): Promise<string | null> {
  if (typeof window === 'undefined' || !('caches' in window)) return null;
  const candidates = getMediaUrlCandidates(audioUrl);
  if (candidates.length === 0 && !audioUrl) return null;

  try {
    const cache = await caches.open(OFFLINE_AUDIO_CACHE_NAME);
    let match: Response | undefined;
    for (const url of [...candidates, audioUrl]) {
      if (!url) continue;
      match = await cache.match(url);
      if (match) break;
    }
    if (!match) return null;
    const blob = await match.blob();
    if (!blob || blob.size === 0) return null;
    const amrWavUrl = await decodeAmrBlobToWavUrl(blob);
    if (amrWavUrl) return amrWavUrl;
    return URL.createObjectURL(blob);
  } catch {
    return null;
  }
}

export async function removeOfflineAudio(audioId: string): Promise<void> {
  const map = readOfflineMetaMap();
  const entry = map[audioId];
  if (entry && typeof window !== 'undefined' && 'caches' in window) {
    try {
      const cache = await caches.open(OFFLINE_AUDIO_CACHE_NAME);
      const urls = new Set([
        ...getMediaUrlCandidates(entry.audio.audio_url),
        entry.audio.audio_url,
      ]);
      for (const u of urls) {
        if (u) await cache.delete(u);
      }
    } catch {
      // Ignore cache delete failure
    }
  }
  delete map[audioId];
  writeOfflineMetaMap(map);
}

export async function clearAllOfflineAudios(): Promise<void> {
  if (typeof window !== 'undefined' && 'caches' in window) {
    try {
      await caches.delete(OFFLINE_AUDIO_CACHE_NAME);
    } catch {
      // Ignore cache delete failure
    }
  }
  writeOfflineMetaMap({});
}

export interface ParsedBatchMediaLink {
  rawUrl: string;
  normalizedUrl: string;
  error: string | null;
}

export function extractTitleFromMediaUrl(rawUrl: string): string {
  const parsed = parseUrlSafe(rawUrl);
  if (!parsed) return '';
  const segments = parsed.pathname.split('/').filter(Boolean);
  const last = segments[segments.length - 1] || '';
  if (!last) return '';
  let decoded = last;
  try {
    decoded = decodeURIComponent(last);
  } catch {
    decoded = last;
  }
  const withoutExt = decoded.replace(/\.[^.]{1,6}$/, '').trim();
  const normalized = withoutExt.replace(/\s+/g, ' ').trim();
  const lower = normalized.toLowerCase();
  const genericNames = new Set([
    'watch',
    'video',
    'videos',
    'reel',
    'reels',
    'share',
    'dl',
    'download',
    'uc',
    'open',
    'view',
    'file',
    'media',
    'videoplayback',
    'index',
  ]);
  if (!normalized || genericNames.has(lower) || normalized.length < 2) {
    return '';
  }
  return normalized;
}

export function parseBatchMediaLinks(rawText: string): ParsedBatchMediaLink[] {
  if (!rawText || !rawText.trim()) return [];
  const matches = Array.from(rawText.matchAll(/https?:\/\/[^\s<>"']+/gi)).map((m) =>
    m[0].replace(/[),.;]+$/, '')
  );

  const rawTokens =
    matches.length > 0
      ? matches
      : rawText
          .split(/[\r\n]+/)
          .map((line) => line.trim())
          .filter(Boolean);

  const seen = new Set<string>();
  const results: ParsedBatchMediaLink[] = [];

  for (const token of rawTokens) {
    const clean = extractCleanUrlString(token);
    if (!clean) continue;
    const parsed = parseUrlSafe(clean);
    if (!parsed || (parsed.protocol !== 'http:' && parsed.protocol !== 'https:')) {
      results.push({
        rawUrl: token,
        normalizedUrl: '',
        error: 'Invalid link format (must start with https:// or http://).',
      });
      continue;
    }

    const shareProblem = detectUnplayableShareLink(parsed.href);
    const normalized = normalizeMediaUrl(parsed.href) || parsed.href;
    const dedupeKey = normalized.toLowerCase();
    if (seen.has(dedupeKey)) continue;
    seen.add(dedupeKey);

    results.push({
      rawUrl: clean,
      normalizedUrl: normalized,
      error: shareProblem,
    });
  }

  return results;
}

export function buildNumberedBatchTitle(opts: {
  baseTitle: string;
  startNumber: number;
  index: number;
  totalCount: number;
  fallbackTitle?: string;
  fallbackSeriesPrefix?: string;
  forceNumberSingle?: boolean;
}): string {
  const safeStart =
    Number.isFinite(opts.startNumber) && opts.startNumber >= 1
      ? Math.floor(opts.startNumber)
      : 1;
  const seqNum = safeStart + opts.index;
  const cleanBase = opts.baseTitle.trim().replace(/[_\-\s]+$/, '');

  if (cleanBase) {
    if (opts.totalCount > 1) {
      return `${cleanBase}_${seqNum}`;
    }
    if (opts.forceNumberSingle && !/[_\s-]\d+$/.test(cleanBase)) {
      return `${cleanBase}_${seqNum}`;
    }
    return opts.baseTitle.trim();
  }

  const cleanFallback = (opts.fallbackTitle || '').trim();
  if (cleanFallback) {
    if (opts.totalCount === 1 || /\d$/.test(cleanFallback)) {
      return cleanFallback;
    }
    return `${cleanFallback.replace(/[_\-\s]+$/, '')}_${seqNum}`;
  }

  const series = (opts.fallbackSeriesPrefix || 'Track').trim().replace(/[_\-\s]+$/, '') || 'Track';
  return `${series}_${seqNum}`;
}

