import { LocalNotifications } from '@capacitor/local-notifications';
import type { LanguageCode } from '../types/database';
import { getTodaysSunnahChallenge, todayIsoDate } from './communityTools';
import { isNativeMobileApp } from './native';
import {
  calculatePrayerSchedule,
  getSavedPrayerLocation,
  type PrayerNameKey,
  readCachedPrayerTimeSettings,
} from './prayerTimes';
import { isSupabaseConfigured, supabase } from './supabase';

export type LiveAlertKind =
  | 'audio'
  | 'video'
  | 'reel'
  | 'announcement'
  | 'notification'
  | 'prayer'
  | 'reminder';

export interface LiveAlertPayload {
  id: string;
  kind: LiveAlertKind;
  title: string;
  body: string;
  targetId?: string;
  createdAt?: string;
}

const PREF_KEY = 'ht_phone_alerts_enabled_v1';
const NATIVE_PERM_CACHE_KEY = 'ht_native_notif_perm_v1';
const SEEN_CURSOR_KEY = 'ht_seen_media_cursor_v1';
const SENT_REMINDERS_KEY = 'ht_sent_periodic_reminders_v1';
const LAST_GENTLE_TIP_TS_KEY = 'ht_last_gentle_tip_ts_v1';
const ANDROID_CHANNEL_ID = 'hanyar-tsira-alerts';
const LOGO_ICON = './apple-touch-icon.png';

let nativeChannelReady = false;
let nativeNotifSeq = Math.floor(Date.now() % 100000) + 1000;

function mapCapacitorPermission(display?: string): NotificationPermission {
  if (display === 'granted') return 'granted';
  if (display === 'denied') return 'denied';
  return 'default';
}

function readCachedNativePermission(): NotificationPermission {
  try {
    const val = localStorage.getItem(NATIVE_PERM_CACHE_KEY);
    if (val === 'granted' || val === 'denied' || val === 'default') return val;
  } catch {
    // ignore
  }
  return 'default';
}

function writeCachedNativePermission(perm: NotificationPermission) {
  try {
    localStorage.setItem(NATIVE_PERM_CACHE_KEY, perm);
  } catch {
    // ignore
  }
}

function nextNativeNotificationId(tag?: string): number {
  nativeNotifSeq = (nativeNotifSeq + 1) % 2147480000;
  if (nativeNotifSeq < 1000) nativeNotifSeq = 1000;
  if (!tag) return nativeNotifSeq;
  let hash = 0;
  for (let i = 0; i < tag.length; i++) {
    hash = (hash * 31 + tag.charCodeAt(i)) | 0;
  }
  const abs = Math.abs(hash) % 2000000000;
  return abs >= 1000 ? abs : nativeNotifSeq;
}

async function ensureAndroidNotificationChannel(): Promise<void> {
  if (!isNativeMobileApp() || nativeChannelReady) return;
  try {
    await LocalNotifications.createChannel({
      id: ANDROID_CHANNEL_ID,
      name: 'Hanyar Tsira Alerts',
      description: 'Prayer times, new lectures, and daily Islamic reminders',
      importance: 4,
      visibility: 1,
      vibration: true,
      lights: true,
    });
    nativeChannelReady = true;
  } catch {
    // Channel creation is Android-only; ignore cleanly on iOS or unsupported runtimes
  }
}

interface SeenCursors {
  audios?: string;
  videos?: string;
  reels?: string;
  announcements?: string;
}

function readCursors(): SeenCursors {
  try {
    const raw = localStorage.getItem(SEEN_CURSOR_KEY);
    return raw ? (JSON.parse(raw) as SeenCursors) : {};
  } catch {
    return {};
  }
}

function writeCursors(cursors: SeenCursors) {
  try {
    localStorage.setItem(SEEN_CURSOR_KEY, JSON.stringify(cursors));
  } catch {
    // ignore storage errors
  }
}

function hasSentReminderKey(key: string): boolean {
  try {
    const raw = localStorage.getItem(SENT_REMINDERS_KEY);
    const list = raw ? (JSON.parse(raw) as string[]) : [];
    return Array.isArray(list) && list.includes(key);
  } catch {
    return false;
  }
}

function markSentReminderKey(key: string) {
  try {
    const raw = localStorage.getItem(SENT_REMINDERS_KEY);
    const list = raw ? (JSON.parse(raw) as string[]) : [];
    const next = Array.isArray(list) ? list.slice(-60) : [];
    if (!next.includes(key)) next.push(key);
    localStorage.setItem(SENT_REMINDERS_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
}

export function isPhoneNotificationSupported(): boolean {
  if (isNativeMobileApp()) return true;
  return typeof window !== 'undefined' && 'Notification' in window;
}

export function getPhoneNotificationPermission(): NotificationPermission | 'unsupported' {
  if (isNativeMobileApp()) return readCachedNativePermission();
  if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
  return Notification.permission;
}

export async function syncPhoneNotificationPermission(): Promise<NotificationPermission | 'unsupported'> {
  if (isNativeMobileApp()) {
    try {
      const status = await LocalNotifications.checkPermissions();
      const mapped = mapCapacitorPermission(status.display);
      writeCachedNativePermission(mapped);
      return mapped;
    } catch {
      return readCachedNativePermission();
    }
  }
  return getPhoneNotificationPermission();
}

export function isPhoneAlertsEnabled(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const pref = localStorage.getItem(PREF_KEY);
    if (pref === '0') return false;
    return isPhoneNotificationSupported() && getPhoneNotificationPermission() === 'granted';
  } catch {
    return false;
  }
}

export function setPhoneAlertsEnabledPreference(enabled: boolean) {
  try {
    localStorage.setItem(PREF_KEY, enabled ? '1' : '0');
  } catch {
    // ignore
  }
}

export async function showNativePhoneNotification(payload: {
  title: string;
  body: string;
  tag?: string;
}): Promise<boolean> {
  const pref = (() => {
    try {
      return localStorage.getItem(PREF_KEY);
    } catch {
      return null;
    }
  })();
  if (pref === '0') return false;

  if (isNativeMobileApp()) {
    try {
      const status = await LocalNotifications.checkPermissions();
      const mapped = mapCapacitorPermission(status.display);
      writeCachedNativePermission(mapped);
      if (mapped !== 'granted') return false;

      await ensureAndroidNotificationChannel();
      await LocalNotifications.schedule({
        notifications: [
          {
            id: nextNativeNotificationId(payload.tag),
            title: payload.title,
            body: payload.body,
            largeBody: payload.body,
            channelId: ANDROID_CHANNEL_ID,
            foreground: true,
            autoCancel: true,
            isExactNotification: false,
            schedule: { at: new Date(Date.now() + 250) },
          },
        ],
      });
      return true;
    } catch {
      return false;
    }
  }

  if (typeof window === 'undefined' || !('Notification' in window)) return false;
  if (Notification.permission !== 'granted') return false;

  const options: NotificationOptions = {
    body: payload.body,
    icon: LOGO_ICON,
    badge: LOGO_ICON,
    tag: payload.tag || `ht-${Date.now()}`,
  };

  try {
    if ('serviceWorker' in navigator) {
      const reg = await Promise.race([
        navigator.serviceWorker.ready,
        new Promise<null>((resolve) => window.setTimeout(() => resolve(null), 1500)),
      ]);
      if (reg && typeof reg.showNotification === 'function') {
        await reg.showNotification(payload.title, options);
        return true;
      }
    }
  } catch {
    // fallback to Notification constructor below
  }

  try {
    const n = new Notification(payload.title, options);
    n.onclick = () => {
      try {
        window.focus();
      } catch {
        // ignore
      }
      n.close();
    };
    return true;
  } catch {
    return false;
  }
}

export function emitLiveAlert(alert: LiveAlertPayload, showNative = true) {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent<LiveAlertPayload>('ht-live-alert', { detail: alert }));
  if (showNative) {
    void showNativePhoneNotification({
      title: alert.title,
      body: alert.body,
      tag: `ht-${alert.kind}-${alert.id}`,
    });
  }
}

export async function requestPhoneAlertPermission(lang: LanguageCode): Promise<{
  granted: boolean;
  permission: NotificationPermission | 'unsupported';
}> {
  let perm: NotificationPermission | 'unsupported' = 'unsupported';

  if (isNativeMobileApp()) {
    try {
      await ensureAndroidNotificationChannel();
      let status = await LocalNotifications.checkPermissions();
      if (status.display !== 'granted') {
        status = await LocalNotifications.requestPermissions();
      }
      perm = mapCapacitorPermission(status.display);
      writeCachedNativePermission(perm);
    } catch {
      perm = readCachedNativePermission();
    }
  } else {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      return { granted: false, permission: 'unsupported' };
    }
    perm = Notification.permission;
    if (perm === 'default') {
      try {
        perm = await Notification.requestPermission();
      } catch {
        perm = Notification.permission;
      }
    }
  }

  const granted = perm === 'granted';
  if (granted) {
    setPhoneAlertsEnabledPreference(true);
    const title =
      lang === 'ha'
        ? 'An kunna sanarwar Hanyar Tsira'
        : lang === 'ar'
          ? 'تم تفعيل إشعارات طريق النجاة'
          : 'Hanyar Tsira Alerts Enabled';
    const body =
      lang === 'ha'
        ? 'Za ka rika samun sanarwa a saman wayarka lokacin sallah, sabon karatu, ko tunatarwa mai muhimmanci.'
        : lang === 'ar'
          ? 'ستصلك تنبيهات في أعلى هاتفك لمواقيت الصلاة والدروس والتذكيرات المهمة.'
          : 'You will now receive top-of-phone notifications for prayer times, new lectures, and daily reminders.';

    emitLiveAlert({
      id: `welcome-${Date.now()}`,
      kind: 'notification',
      title,
      body,
    });
  }

  return { granted, permission: perm };
}

function localizeUploadAlert(
  kind: LiveAlertKind,
  rawTitle: string,
  lang: LanguageCode
): { title: string; body: string } {
  if (lang === 'ha') {
    const headers: Record<LiveAlertKind, string> = {
      audio: 'Sabon Karatu (Audio)',
      video: 'Sabon Bidiyo',
      reel: 'Sabon Gajeren Bidiyo (Reel)',
      announcement: 'Sabuwar Sanarwa / Tunatarwa',
      notification: 'Sabuwar Sanarwa',
      prayer: 'Lokacin Sallah',
      reminder: 'Tunatarwar Ibada',
    };
    return {
      title: headers[kind],
      body: rawTitle || 'An dora sabon sako a Hanyar Tsira. Danna domin budewa.',
    };
  }
  if (lang === 'ar') {
    const headers: Record<LiveAlertKind, string> = {
      audio: 'درس صوتي جديد',
      video: 'فيديو جديد',
      reel: 'مقطع قصير جديد',
      announcement: 'تذكير / إعلان جديد',
      notification: 'إشعار جديد',
      prayer: 'حان وقت الصلاة',
      reminder: 'تذكير يومي',
    };
    return {
      title: headers[kind],
      body: rawTitle || 'تم نشر محتوى جديد في تطبيق طريق النجاة.',
    };
  }
  const headers: Record<LiveAlertKind, string> = {
    audio: 'New Audio Lecture Uploaded',
    video: 'New Video Uploaded',
    reel: 'New Short Reel Uploaded',
    announcement: 'New Daily Reminder / Notice',
    notification: 'New Notification',
    prayer: 'Prayer Time Alert',
    reminder: 'Islamic Reminder',
  };
  return {
    title: headers[kind],
    body: rawTitle || 'New content is now live on Hanyar Tsira. Tap to open.',
  };
}

export function startUploadRealtimeWatcher(opts: {
  userId: string | null;
  lang: LanguageCode;
}): () => void {
  if (!isSupabaseConfigured) return () => {};

  let active = true;
  const recentIds = new Set<string>();

  const emitOnce = (kind: LiveAlertKind, id: string, rawTitle: string, rawBody?: string) => {
    const key = `${kind}:${id}`;
    if (recentIds.has(key)) return;
    recentIds.add(key);
    if (recentIds.size > 80) {
      const first = recentIds.values().next().value;
      if (first) recentIds.delete(first);
    }
    const localized = localizeUploadAlert(kind, rawTitle, opts.lang);
    emitLiveAlert({
      id,
      kind,
      title: kind === 'notification' ? rawTitle : localized.title,
      body: kind === 'notification' ? rawBody || localized.body : localized.body,
      targetId: id,
    });
  };

  // Establish baseline cursors silently on startup so old content doesn't fire fake alerts
  const syncLatest = async (silentBaseline: boolean) => {
    if (!active) return;
    try {
      const [audRes, vidRes, reelRes, annRes] = await Promise.all([
        supabase
          .from('audios')
          .select('id, title, created_at')
          .eq('is_published', true)
          .order('created_at', { ascending: false })
          .limit(1)
          .maybeSingle(),
        supabase
          .from('videos')
          .select('id, title, created_at')
          .eq('is_published', true)
          .order('created_at', { ascending: false })
          .limit(1)
          .maybeSingle(),
        supabase
          .from('reels')
          .select('id, caption, created_at')
          .eq('status', 'published')
          .eq('visibility', 'public')
          .order('created_at', { ascending: false })
          .limit(1)
          .maybeSingle(),
        supabase
          .from('announcements')
          .select('id, title, created_at')
          .eq('is_active', true)
          .order('created_at', { ascending: false })
          .limit(1)
          .maybeSingle(),
      ]);

      if (!active) return;
      const prev = readCursors();
      const next: SeenCursors = { ...prev };

      const checkItem = (
        key: keyof SeenCursors,
        kind: LiveAlertKind,
        row: { id: string; title?: string | null; caption?: string | null; created_at?: string | null } | null
      ) => {
        if (!row?.id || !row.created_at) return;
        const prevDate = prev[key];
        if (!prevDate) {
          next[key] = row.created_at;
          return;
        }
        if (row.created_at > prevDate) {
          next[key] = row.created_at;
          if (!silentBaseline) {
            emitOnce(kind, row.id, row.title || row.caption || '');
          }
        }
      };

      checkItem('audios', 'audio', audRes.data as { id: string; title?: string; created_at?: string } | null);
      checkItem('videos', 'video', vidRes.data as { id: string; title?: string; created_at?: string } | null);
      checkItem('reels', 'reel', reelRes.data as { id: string; caption?: string; created_at?: string } | null);
      checkItem(
        'announcements',
        'announcement',
        annRes.data as { id: string; title?: string; created_at?: string } | null
      );

      writeCursors(next);
    } catch {
      // ignore transient network errors
    }
  };

  void syncLatest(true);

  const channel = supabase.channel(`ht-live-uploads-${opts.userId || 'anon'}`);

  channel
    .on(
      'postgres_changes',
      { event: 'INSERT', schema: 'public', table: 'audios' },
      (payload) => {
        const row = payload.new as { id?: string; title?: string; is_published?: boolean; created_at?: string };
        if (row?.id && row.is_published !== false) {
          const cur = readCursors();
          if (row.created_at) writeCursors({ ...cur, audios: row.created_at });
          emitOnce('audio', row.id, row.title || '');
        }
      }
    )
    .on(
      'postgres_changes',
      { event: 'INSERT', schema: 'public', table: 'videos' },
      (payload) => {
        const row = payload.new as { id?: string; title?: string; is_published?: boolean; created_at?: string };
        if (row?.id && row.is_published !== false) {
          const cur = readCursors();
          if (row.created_at) writeCursors({ ...cur, videos: row.created_at });
          emitOnce('video', row.id, row.title || '');
        }
      }
    )
    .on(
      'postgres_changes',
      { event: 'INSERT', schema: 'public', table: 'reels' },
      (payload) => {
        const row = payload.new as {
          id?: string;
          caption?: string;
          status?: string;
          visibility?: string;
          created_at?: string;
        };
        if (row?.id && row.status === 'published' && row.visibility === 'public') {
          const cur = readCursors();
          if (row.created_at) writeCursors({ ...cur, reels: row.created_at });
          emitOnce('reel', row.id, row.caption || '');
        }
      }
    )
    .on(
      'postgres_changes',
      { event: 'INSERT', schema: 'public', table: 'announcements' },
      (payload) => {
        const row = payload.new as { id?: string; title?: string; is_active?: boolean; created_at?: string };
        if (row?.id && row.is_active !== false) {
          const cur = readCursors();
          if (row.created_at) writeCursors({ ...cur, announcements: row.created_at });
          emitOnce('announcement', row.id, row.title || '');
        }
      }
    );

  if (opts.userId) {
    channel.on(
      'postgres_changes',
      {
        event: 'INSERT',
        schema: 'public',
        table: 'notifications',
        filter: `user_id=eq.${opts.userId}`,
      },
      (payload) => {
        const row = payload.new as { id?: string; title?: string; body?: string | null };
        if (row?.id && row.title) {
          emitOnce('notification', row.id, row.title, row.body || undefined);
        }
      }
    );
  }

  channel.subscribe();

  // Resilient 45s poll + focus check fallback
  const interval = window.setInterval(() => {
    if (document.visibilityState === 'visible') {
      void syncLatest(false);
    }
  }, 45_000);

  const onFocus = () => {
    void syncLatest(false);
  };
  window.addEventListener('focus', onFocus);

  return () => {
    active = false;
    window.clearInterval(interval);
    window.removeEventListener('focus', onFocus);
    void supabase.removeChannel(channel);
  };
}

const PRAYER_ALERT_KEYS: PrayerNameKey[] = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'];

function getPrayerDisplayLabel(key: PrayerNameKey, lang: LanguageCode): string {
  if (lang === 'ha') {
    return {
      fajr: 'Sallar Asubahi',
      sunrise: 'Fitowar Rana',
      dhuhr: 'Sallar Azahar',
      asr: "Sallar La'asar",
      maghrib: 'Sallar Magariba',
      isha: "Sallar Isha'i",
    }[key];
  }
  if (lang === 'ar') {
    return {
      fajr: 'صلاة الفجر',
      sunrise: 'الشروق',
      dhuhr: 'صلاة الظهر',
      asr: 'صلاة العصر',
      maghrib: 'صلاة المغرب',
      isha: 'صلاة العشاء',
    }[key];
  }
  return {
    fajr: 'Fajr Prayer',
    sunrise: 'Sunrise',
    dhuhr: 'Dhuhr Prayer',
    asr: 'Asr Prayer',
    maghrib: 'Maghrib Prayer',
    isha: 'Isha Prayer',
  }[key];
}

/**
 * Calm periodic scheduler that sends top-of-phone alerts for:
 *  1) Obligatory prayer times (at Adhan time + 10 min before)
 *  2) Morning & Evening Adhkar windows, Friday Surah Al-Kahf, and daily Sunnah reminders
 * Rate-limited cleanly with localStorage deduplication so it feels natural like a native app.
 */
export function startPeriodicIslamicNotifications(opts: {
  lang: LanguageCode;
}): () => void {
  if (typeof window === 'undefined') return () => {};

  const checkAndNotify = () => {
    try {
      if (localStorage.getItem(PREF_KEY) === '0') return;
    } catch {
      // ignore
    }

    const now = new Date();
    const today = todayIsoDate();
    const loc = getSavedPrayerLocation();
    const settings = readCachedPrayerTimeSettings();
    const schedule = calculatePrayerSchedule(loc, now, settings);

    // Current local time in selected city's timezone (in minutes since midnight)
    const utcMs = now.getTime() + now.getTimezoneOffset() * 60000;
    const cityNow = new Date(utcMs + loc.tzOffsetHours * 3600000);
    const nowMinutes = cityNow.getHours() * 60 + cityNow.getMinutes();

    // 1. Check Obligatory Prayer Adhan & 10-min Pre-Alert
    for (const item of schedule.items) {
      if (!PRAYER_ALERT_KEYS.includes(item.key)) continue;
      const prayerMin = Math.round(item.hoursFloat * 60);
      const diff = nowMinutes - prayerMin;

      // Exact Adhan window (0 to +3 mins past Adhan)
      if (diff >= 0 && diff <= 3) {
        const adhanKey = `prayer-adhan:${today}:${item.key}`;
        if (!hasSentReminderKey(adhanKey)) {
          markSentReminderKey(adhanKey);
          const pName = getPrayerDisplayLabel(item.key, opts.lang);
          emitLiveAlert({
            id: adhanKey,
            kind: 'prayer',
            title:
              opts.lang === 'ha'
                ? `Lokacin ${pName} Ya Yi (${item.timeStr})`
                : opts.lang === 'ar'
                  ? `حان الآن موعد ${pName} (${item.timeStr})`
                  : `${pName} Time (${item.timeStr})`,
            body:
              opts.lang === 'ha'
                ? `Garin ${loc.name} · Hayya ‘alas-Salah — lokacin gabatar da sallah ya shiga.`
                : opts.lang === 'ar'
                  ? `${loc.name} · حي على الصلاة — حان وقت إقامة الصلاة.`
                  : `${loc.name} · It is time for ${pName}. Tap to view prayer times & Qibla.`,
          });
          return;
        }
      }

      // 10-minute gentle pre-prayer reminder
      if (diff >= -11 && diff <= -8) {
        const soonKey = `prayer-soon:${today}:${item.key}`;
        if (!hasSentReminderKey(soonKey)) {
          markSentReminderKey(soonKey);
          const pName = getPrayerDisplayLabel(item.key, opts.lang);
          emitLiveAlert({
            id: soonKey,
            kind: 'prayer',
            title:
              opts.lang === 'ha'
                ? `${pName} Cikin Minti 10 (${item.timeStr})`
                : opts.lang === 'ar'
                  ? `تبقى ١٠ دقائق على ${pName}`
                  : `${pName} in ~10 Minutes`,
            body:
              opts.lang === 'ha'
                ? `Ku shirya yin alwala a garin ${loc.name}.`
                : opts.lang === 'ar'
                  ? `استعد للوضوء والصلاة (${loc.name}).`
                  : `Prepare for Wudu and Salah (${loc.name} · ${item.timeStr}).`,
          });
          return;
        }
      }
    }

    // 2. Spaced Gentle Daily Reminders (at least 22 minutes between periodic reminders)
    const nowMs = Date.now();
    let lastTipMs = 0;
    try {
      lastTipMs = Number(localStorage.getItem(LAST_GENTLE_TIP_TS_KEY) || 0) || 0;
    } catch {
      lastTipMs = 0;
    }
    if (nowMs - lastTipMs < 22 * 60 * 1000) return;

    const hr = cityNow.getHours();

    // Window A: Morning Adhkar (05:30 - 10:30)
    if (hr >= 5 && hr <= 10) {
      const mKey = `adhkar-morning:${today}`;
      if (!hasSentReminderKey(mKey)) {
        markSentReminderKey(mKey);
        try {
          localStorage.setItem(LAST_GENTLE_TIP_TS_KEY, String(nowMs));
        } catch {
          // ignore
        }
        emitLiveAlert({
          id: mKey,
          kind: 'reminder',
          targetId: 'tasbih',
          title:
            opts.lang === 'ha'
              ? 'Zikirin Safiya (Morning Adhkar)'
              : opts.lang === 'ar'
                ? 'أذكار الصباح'
                : 'Morning Adhkar Reminder',
          body:
            opts.lang === 'ha'
              ? 'Fara ranarka da zikirin Allah da neman tsari domin kariya da albarka.'
              : opts.lang === 'ar'
                ? 'ابدأ يومك بأذكار الصباح وحصن نفسك بذكر الله.'
                : 'Take a moment for your morning Adhkar and Tasbih for peace and protection.',
        });
        return;
      }
    }

    // Window B: Evening Adhkar (16:00 - 19:59)
    if (hr >= 16 && hr <= 19) {
      const eKey = `adhkar-evening:${today}`;
      if (!hasSentReminderKey(eKey)) {
        markSentReminderKey(eKey);
        try {
          localStorage.setItem(LAST_GENTLE_TIP_TS_KEY, String(nowMs));
        } catch {
          // ignore
        }
        emitLiveAlert({
          id: eKey,
          kind: 'reminder',
          targetId: 'tasbih',
          title:
            opts.lang === 'ha'
              ? 'Zikirin Maraice (Evening Adhkar)'
              : opts.lang === 'ar'
                ? 'أذكار المساء'
                : 'Evening Adhkar Reminder',
          body:
            opts.lang === 'ha'
              ? 'Lokacin zikirin yamma ya shiga. Danna domin karanta addu’o’in kariya.'
              : opts.lang === 'ar'
                ? 'حان وقت أذكار المساء. اضغط لفتح الأذكار اليومية.'
                : 'Evening Adhkar window is open. Tap to recite your evening supplications.',
        });
        return;
      }
    }

    // Window C: Friday (Jumu'ah) Surah Al-Kahf reminder
    if (cityNow.getDay() === 5 && hr >= 8 && hr <= 17) {
      const jKey = `jumuah-kahf:${today}`;
      if (!hasSentReminderKey(jKey)) {
        markSentReminderKey(jKey);
        try {
          localStorage.setItem(LAST_GENTLE_TIP_TS_KEY, String(nowMs));
        } catch {
          // ignore
        }
        emitLiveAlert({
          id: jKey,
          kind: 'reminder',
          targetId: 'quran',
          title:
            opts.lang === 'ha'
              ? 'Ranar Juma’a · Suratul Kahf'
              : opts.lang === 'ar'
                ? 'يوم الجمعة · سورة الكهف'
                : 'Jumu’ah Mubarak · Surah Al-Kahf',
          body:
            opts.lang === 'ha'
              ? 'Karanta Suratul Kahf ka yawaita salati ga Annabi ﷺ a wannan rana mai albarka.'
              : opts.lang === 'ar'
                ? 'لا تنس قراءة سورة الكهف والإكثار من الصلاة على النبي ﷺ.'
                : 'Recite Surah Al-Kahf and send abundant Salawat upon Prophet Muhammad ﷺ.',
        });
        return;
      }
    }

    // Window D: Daily Sunnah / Quran Reminder (rotate smoothly every ~25+ mins when active)
    const slot = Math.floor(nowMinutes / 180); // max once per 3-hour window
    const sunnahKey = `daily-sunnah:${today}:${slot}`;
    if (!hasSentReminderKey(sunnahKey)) {
      markSentReminderKey(sunnahKey);
      try {
        localStorage.setItem(LAST_GENTLE_TIP_TS_KEY, String(nowMs));
      } catch {
        // ignore
      }
      const challenge = getTodaysSunnahChallenge();
      const bodyText =
        opts.lang === 'ha'
          ? challenge.ha
          : opts.lang === 'ar'
            ? challenge.ar
            : challenge.en;
      emitLiveAlert({
        id: sunnahKey,
        kind: 'reminder',
        targetId: 'duas',
        title:
          opts.lang === 'ha'
            ? 'Tunatarwar Sunnah Ta Yau'
            : opts.lang === 'ar'
              ? 'تذكير بسنن اليوم'
              : 'Gentle Sunnah Reminder',
        body: bodyText,
      });
    }
  };

  // Delay first check slightly so splash finishes cleanly before a gentle reminder appears
  const startupTimer = window.setTimeout(() => {
    if (document.visibilityState === 'visible') {
      checkAndNotify();
    }
  }, 5500);

  const pollTimer = window.setInterval(() => {
    if (document.visibilityState === 'visible') {
      checkAndNotify();
    }
  }, 20_000);

  const onVisible = () => {
    if (document.visibilityState === 'visible') {
      checkAndNotify();
    }
  };
  document.addEventListener('visibilitychange', onVisible);

  return () => {
    window.clearTimeout(startupTimer);
    window.clearInterval(pollTimer);
    document.removeEventListener('visibilitychange', onVisible);
  };
}
