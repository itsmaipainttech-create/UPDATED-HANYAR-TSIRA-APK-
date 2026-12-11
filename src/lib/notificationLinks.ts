import { isSafeHttpUrl } from './supabase';

export interface NotificationActionLink {
  url: string;
  label: string;
  isApkLink: boolean;
}

export interface ParsedNotificationTextSegment {
  type: 'text' | 'link';
  value: string;
  url?: string;
}

export interface ParsedNotificationContent {
  cleanText: string;
  segments: ParsedNotificationTextSegment[];
  actionLinks: NotificationActionLink[];
}

const STRUCTURED_LINK_LINE_RE = /^\s*(?:🔗\s*)?(?:\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)|(?:([^:\n]{1,60}):\s*)?(https?:\/\/[^\s]+))\s*$/i;
const INLINE_URL_RE = /(https?:\/\/[^\s<>()]+(?:\([^\s<>()]*\)[^\s<>()]*)*)/gi;

function stripTrailingPunctuation(rawUrl: string): { clean: string; trailing: string } {
  let clean = rawUrl;
  let trailing = '';
  while (clean.length > 0 && /[.,!?;:'"]$/.test(clean)) {
    trailing = clean.slice(-1) + trailing;
    clean = clean.slice(0, -1);
  }
  return { clean, trailing };
}

export function isApkDownloadUrl(url: string): boolean {
  const lower = url.toLowerCase();
  return lower.includes('.apk') || lower.includes('/releases') || lower.includes('download');
}

export function isDirectApkFileUrl(url: string): boolean {
  const lower = url.toLowerCase();
  if (/\.apk(?:$|[?#])/i.test(lower)) return true;
  if (lower.includes('/releases/latest/download/') || lower.includes('/releases/download/')) return true;
  if (lower.includes('dropbox.com') && (lower.includes('dl=1') || lower.includes('.apk'))) return true;
  if (lower.includes('drive.google.com/uc') && lower.includes('export=download')) return true;
  return false;
}

export function normalizeHttpUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  return isSafeHttpUrl(candidate) ? candidate : null;
}

export function formatBroadcastBodyWithLink(
  body: string,
  linkUrl?: string | null,
  linkLabel?: string | null
): string {
  const cleanBody = body.trim();
  const normalizedUrl = linkUrl ? normalizeHttpUrl(linkUrl) : null;
  if (!normalizedUrl) return cleanBody;
  if (cleanBody.includes(normalizedUrl)) return cleanBody;

  const cleanLabel = linkLabel?.trim();
  const footer = cleanLabel
    ? `🔗 ${cleanLabel}: ${normalizedUrl}`
    : `🔗 ${normalizedUrl}`;
  return cleanBody ? `${cleanBody}\n\n${footer}` : footer;
}

function appendTextSegment(segments: ParsedNotificationTextSegment[], text: string): void {
  if (!text) return;
  const prev = segments[segments.length - 1];
  if (prev && prev.type === 'text') {
    prev.value += text;
  } else {
    segments.push({ type: 'text', value: text });
  }
}

export function parseNotificationContent(
  body: string | null | undefined,
  defaultLabel = 'Open Link'
): ParsedNotificationContent {
  if (!body) {
    return { cleanText: '', segments: [], actionLinks: [] };
  }

  const lines = body.split(/\r?\n/);
  const textLines: string[] = [];
  const actionLinks: NotificationActionLink[] = [];
  const seenUrls = new Set<string>();

  for (const line of lines) {
    const trimmed = line.trim();
    // Only strip dedicated structured link lines created by the Broadcast link field (starting with 🔗 or Markdown [label](url))
    if (trimmed.startsWith('🔗') || /^\[[^\]]+\]\(https?:\/\/[^\s)]+\)$/i.test(trimmed)) {
      const m = trimmed.match(STRUCTURED_LINK_LINE_RE);
      if (m) {
        const mdLabel = m[1]?.trim();
        const mdUrl = m[2]?.trim();
        const prefixLabel = m[3]?.trim();
        const rawUrl = mdUrl || m[4]?.trim() || '';
        const { clean } = stripTrailingPunctuation(rawUrl);
        if (isSafeHttpUrl(clean)) {
          if (!seenUrls.has(clean)) {
            seenUrls.add(clean);
            actionLinks.push({
              url: clean,
              label: mdLabel || prefixLabel || defaultLabel,
              isApkLink: isApkDownloadUrl(clean),
            });
          }
          continue;
        }
      }
    }
    textLines.push(line);
  }

  const cleanText = textLines.join('\n').trim();
  const segments: ParsedNotificationTextSegment[] = [];

  if (cleanText) {
    let lastIndex = 0;
    INLINE_URL_RE.lastIndex = 0;
    let match: RegExpExecArray | null;
    while ((match = INLINE_URL_RE.exec(cleanText)) !== null) {
      const start = match.index;
      if (start > lastIndex) {
        appendTextSegment(segments, cleanText.slice(lastIndex, start));
      }
      const rawMatched = match[0];
      const { clean, trailing } = stripTrailingPunctuation(rawMatched);
      if (isSafeHttpUrl(clean)) {
        const isApk = isApkDownloadUrl(clean);
        if (!seenUrls.has(clean)) {
          seenUrls.add(clean);
          actionLinks.push({
            url: clean,
            label: defaultLabel,
            isApkLink: isApk,
          });
        }
        if (isApk) {
          // Strip trailing ": " or spaces immediately preceding an extracted APK URL so no raw URL clutter remains
          const prev = segments[segments.length - 1];
          if (prev && prev.type === 'text') {
            prev.value = prev.value.replace(/[\s:–—-]+$/, '');
            if (!prev.value) segments.pop();
          }
        } else {
          segments.push({ type: 'link', value: clean, url: clean });
          if (trailing) {
            appendTextSegment(segments, trailing);
          }
        }
      } else {
        appendTextSegment(segments, rawMatched);
      }
      lastIndex = start + rawMatched.length;
    }

    if (lastIndex < cleanText.length) {
      appendTextSegment(segments, cleanText.slice(lastIndex));
    }

    // Trim trailing/leading blank lines left behind if inline APK URLs were extracted
    while (segments.length > 0 && segments[segments.length - 1].type === 'text') {
      const lastSeg = segments[segments.length - 1];
      lastSeg.value = lastSeg.value.replace(/\s+$/, '');
      if (!lastSeg.value) {
        segments.pop();
      } else {
        break;
      }
    }
  }

  const finalCleanText = segments
    .map((s) => s.value)
    .join('')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  return { cleanText: finalCleanText, segments, actionLinks };
}
