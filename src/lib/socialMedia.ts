import { extractCleanUrlString, normalizeMediaUrl } from './offlineAudio';

export type ResolvedMediaResult =
  | {
      kind: 'direct';
      src: string;
      platform: string;
      originalUrl: string;
    }
  | {
      kind: 'iframe';
      embedUrl: string;
      altEmbedUrl?: string;
      thumbnailUrl?: string;
      platform: string;
      originalUrl: string;
    }
  | {
      kind: 'external';
      platform: string;
      originalUrl: string;
      thumbnailUrl?: string;
    };

export function resolveSocialVideoUrl(raw: string | null | undefined): ResolvedMediaResult {
  const trimmed = extractCleanUrlString(raw);
  if (!trimmed) {
    return { kind: 'direct', src: '', platform: 'Video', originalUrl: '' };
  }

  let u: URL;
  try {
    u = new URL(trimmed, window.location.origin);
  } catch {
    return {
      kind: 'direct',
      src: normalizeMediaUrl(trimmed),
      platform: 'Video',
      originalUrl: trimmed,
    };
  }

  const host = u.hostname.replace(/^(www\.|m\.|mobile\.)/i, '').toLowerCase();
  const path = u.pathname;

  // 1. Direct video file extensions or known direct-stream hosts
  if (
    /\.(mp4|webm|mov|m4v|ogg|ogv|m3u8)(\?.*)?$/i.test(path) ||
    host.endsWith('supabase.co') ||
    host.endsWith('supabase.in') ||
    host === 'dropbox.com' ||
    host.endsWith('.dropbox.com') ||
    host.endsWith('dropboxusercontent.com') ||
    (host === 'archive.org' && path.startsWith('/download/'))
  ) {
    return {
      kind: 'direct',
      src: normalizeMediaUrl(trimmed),
      platform: 'Direct Video',
      originalUrl: u.href,
    };
  }

  // 2. YouTube & YouTube Shorts
  if (host === 'youtu.be' || host === 'youtube.com' || host === 'youtube-nocookie.com') {
    let videoId = '';
    if (host === 'youtu.be') {
      videoId = path.replace(/^\/+/, '').split('/')[0] || '';
    } else if (path === '/watch') {
      videoId = u.searchParams.get('v') || '';
    } else if (
      path.startsWith('/shorts/') ||
      path.startsWith('/embed/') ||
      path.startsWith('/live/')
    ) {
      videoId = path.split('/')[2] || '';
    }
    const cleanId = videoId.replace(/[^a-zA-Z0-9_-]/g, '');
    if (cleanId) {
      return {
        kind: 'iframe',
        embedUrl: `https://www.youtube.com/embed/${cleanId}?playsinline=1&rel=0`,
        altEmbedUrl: `https://www.youtube-nocookie.com/embed/${cleanId}?playsinline=1&rel=0`,
        thumbnailUrl: `https://i.ytimg.com/vi/${cleanId}/hqdefault.jpg`,
        platform: 'YouTube',
        originalUrl: u.href,
      };
    }
    return { kind: 'external', platform: 'YouTube', originalUrl: u.href };
  }

  // 3. TikTok (Supports /video/ID, /photo/ID, /v/ID, plus short links)
  if (host === 'tiktok.com' || host.endsWith('.tiktok.com')) {
    const match = path.match(/\/(?:video|photo|v)\/(\d+)/);
    if (match?.[1]) {
      const id = match[1];
      return {
        kind: 'iframe',
        // embed/v2 displays TikTok card + poster + play button cleanly without black stalling on mobile 4G;
        // player/v1 with embed_from=oembed&autoplay=1&muted=1 is available via 1-tap Switch Player.
        embedUrl: `https://www.tiktok.com/embed/v2/${id}?embed_from=oembed`,
        altEmbedUrl: `https://www.tiktok.com/player/v1/${id}?embed_from=oembed&music_info=1&description=1&autoplay=1&muted=1`,
        platform: 'TikTok',
        originalUrl: u.href,
      };
    }
    // Short links like vt.tiktok.com / vm.tiktok.com / tiktok.com/t/... cannot be resolved client-side due to CORS
    return { kind: 'external', platform: 'TikTok', originalUrl: u.href };
  }

  // 4. Instagram (Reels / Posts / TV)
  if (host === 'instagram.com' || host.endsWith('.instagram.com')) {
    const match = path.match(/\/(reel|reels|p|tv)\/([A-Za-z0-9_-]+)/);
    if (match?.[2]) {
      const kindSeg = match[1] === 'reels' ? 'reel' : match[1];
      return {
        kind: 'iframe',
        embedUrl: `https://www.instagram.com/${kindSeg}/${match[2]}/embed/`,
        altEmbedUrl: `https://www.instagram.com/${kindSeg}/${match[2]}/embed/captioned/`,
        platform: 'Instagram',
        originalUrl: u.href,
      };
    }
    return { kind: 'external', platform: 'Instagram', originalUrl: u.href };
  }

  // 5. Facebook (Videos / Reels / Watch / Share)
  if (host === 'facebook.com' || host.endsWith('.facebook.com') || host === 'fb.watch') {
    if (host === 'fb.watch' || path.includes('/share/')) {
      return { kind: 'external', platform: 'Facebook', originalUrl: u.href };
    }
    return {
      kind: 'iframe',
      embedUrl: `https://www.facebook.com/plugins/video.php?href=${encodeURIComponent(u.href)}&show_text=false&width=400`,
      platform: 'Facebook',
      originalUrl: u.href,
    };
  }

  // 6. X / Twitter
  if (host === 'x.com' || host === 'twitter.com') {
    const match = path.match(/\/status\/(\d+)/);
    if (match?.[1]) {
      return {
        kind: 'iframe',
        embedUrl: `https://platform.twitter.com/embed/Tweet.html?id=${match[1]}&theme=dark&dnt=true`,
        platform: 'X (Twitter)',
        originalUrl: u.href,
      };
    }
    return { kind: 'external', platform: 'X (Twitter)', originalUrl: u.href };
  }

  // 7. Vimeo
  if (host === 'vimeo.com' || host === 'player.vimeo.com') {
    const match = path.match(/\/(?:video\/)?(\d+)/);
    if (match?.[1]) {
      return {
        kind: 'iframe',
        embedUrl: `https://player.vimeo.com/video/${match[1]}`,
        platform: 'Vimeo',
        originalUrl: u.href,
      };
    }
  }

  // 8. Dailymotion
  if (host === 'dailymotion.com' || host === 'dai.ly') {
    const match =
      host === 'dai.ly'
        ? path.match(/^\/([A-Za-z0-9]+)/)
        : path.match(/\/video\/([A-Za-z0-9]+)/);
    if (match?.[1]) {
      return {
        kind: 'iframe',
        embedUrl: `https://www.dailymotion.com/embed/video/${match[1]}`,
        thumbnailUrl: `https://www.dailymotion.com/thumbnail/video/${match[1]}`,
        platform: 'Dailymotion',
        originalUrl: u.href,
      };
    }
  }

  // 9. Google Drive video preview
  if (host === 'drive.google.com') {
    const fileMatch = path.match(/\/file\/d\/([A-Za-z0-9_-]+)/);
    const idParam = u.searchParams.get('id');
    const driveId = fileMatch?.[1] || idParam;
    if (driveId) {
      return {
        kind: 'iframe',
        embedUrl: `https://drive.google.com/file/d/${driveId}/preview`,
        platform: 'Google Drive',
        originalUrl: u.href,
      };
    }
  }

  // 10. Internet Archive item page (/details/ID) -> embed player
  if (host === 'archive.org' && path.startsWith('/details/')) {
    const itemId = path.replace(/^\/details\//, '').split('/')[0];
    if (itemId) {
      return {
        kind: 'iframe',
        embedUrl: `https://archive.org/embed/${itemId}`,
        thumbnailUrl: `https://archive.org/services/img/${itemId}`,
        platform: 'Archive.org',
        originalUrl: u.href,
      };
    }
  }

  // 11. Other unknown URLs -> try direct stream if it looks like media, otherwise external open card
  if (path.includes('/video') || u.searchParams.has('mime')) {
    return {
      kind: 'direct',
      src: normalizeMediaUrl(trimmed),
      platform: 'Video',
      originalUrl: u.href,
    };
  }

  return {
    kind: 'external',
    platform: host.split('.')[0]?.toUpperCase() || 'Video Link',
    originalUrl: u.href,
  };
}

export async function fetchSocialVideoThumbnail(url: string): Promise<string | null> {
  const resolved = resolveSocialVideoUrl(url);
  if ('thumbnailUrl' in resolved && resolved.thumbnailUrl) {
    return resolved.thumbnailUrl;
  }
  try {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 3500);
    const res = await fetch(`https://noembed.com/embed?url=${encodeURIComponent(url.trim())}`, {
      signal: controller.signal,
    });
    window.clearTimeout(timer);
    if (!res.ok) return null;
    const data = (await res.json()) as { thumbnail_url?: string };
    return data.thumbnail_url && /^https?:\/\//i.test(data.thumbnail_url) ? data.thumbnail_url : null;
  } catch {
    return null;
  }
}
