import { useEffect, useRef, useState } from 'react';
import { Bell, Clock, ExternalLink, Film, Headphones, Megaphone, Sparkles, Video, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { parseNotificationContent } from '../lib/notificationLinks';
import type { LiveAlertKind, LiveAlertPayload } from '../lib/pushNotifications';
import type { AppRoute } from './Layout';
import type { AdhkarMode } from '../pages/AdhkarPage';

export function LiveNotificationBanner({
  onNavigate,
  onOpenVideo,
  onOpenAdhkarTab,
}: {
  onNavigate: (route: AppRoute) => void;
  onOpenVideo: (videoId: string) => void;
  onOpenAdhkarTab?: (tab: AdhkarMode) => void;
}) {
  const { lang } = useAuth();
  const [alert, setAlert] = useState<LiveAlertPayload | null>(null);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    const onLiveAlert = (ev: Event) => {
      const detail = (ev as CustomEvent<LiveAlertPayload>).detail;
      if (!detail) return;
      setAlert(detail);
      if (timerRef.current) window.clearTimeout(timerRef.current);
      timerRef.current = window.setTimeout(() => {
        setAlert(null);
      }, 6500);
    };
    window.addEventListener('ht-live-alert', onLiveAlert);
    return () => {
      window.removeEventListener('ht-live-alert', onLiveAlert);
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, []);

  if (!alert) return null;

  const IconMap: Record<LiveAlertKind, typeof Bell> = {
    audio: Headphones,
    video: Video,
    reel: Film,
    announcement: Megaphone,
    notification: Bell,
    prayer: Clock,
    reminder: Sparkles,
  };
  const Icon = IconMap[alert.kind] || Bell;

  const defaultLinkLabel = lang === 'ha' ? 'Bude Link' : lang === 'ar' ? 'فتح الرابط' : 'Open Link';
  const parsedBody = parseNotificationContent(alert.body, defaultLinkLabel);
  const primaryLink = parsedBody.actionLinks[0] || null;
  const displayBody = parsedBody.cleanText || alert.body;

  const openAction = () => {
    const current = alert;
    setAlert(null);
    if (current.kind === 'audio') onNavigate('audios');
    else if (current.kind === 'video') {
      if (current.targetId && !current.id.startsWith('welcome')) onOpenVideo(current.targetId);
      else onNavigate('videos');
    } else if (current.kind === 'reel') onNavigate('reels');
    else if (current.kind === 'announcement') onNavigate('home');
    else if (current.kind === 'prayer') {
      if (onOpenAdhkarTab) onOpenAdhkarTab('prayer');
      else onNavigate('adhkar');
    } else if (current.kind === 'reminder') {
      if (current.targetId === 'quran') onNavigate('quran');
      else if (current.targetId === 'duas' && onOpenAdhkarTab) onOpenAdhkarTab('duas');
      else if (onOpenAdhkarTab) onOpenAdhkarTab('tasbih');
      else onNavigate('adhkar');
    } else onNavigate('notifications');
  };

  const openLabel = lang === 'ha' ? 'Bude' : lang === 'ar' ? 'فتح' : 'Open';

  return (
    <div
      role="status"
      aria-live="polite"
      onMouseEnter={() => {
        if (timerRef.current) window.clearTimeout(timerRef.current);
      }}
      onMouseLeave={() => {
        if (timerRef.current) window.clearTimeout(timerRef.current);
        timerRef.current = window.setTimeout(() => setAlert(null), 4000);
      }}
      className="fixed top-[calc(0.6rem+env(safe-area-inset-top))] inset-x-3 sm:inset-x-auto sm:end-4 sm:w-[395px] z-[95] ht-headup-drop"
    >
      <div className="flex items-start gap-3 rounded-xl border border-[#BFDBFE] dark:border-[#FFA500]/50 bg-[#FFFFFF] dark:bg-[#171717] p-3.5 shadow-md">
        <button
          type="button"
          onClick={openAction}
          className="h-10 w-10 rounded-xl bg-[#2563EB] dark:bg-[#FFA500] text-white dark:text-[#0B0B0B] flex items-center justify-center shrink-0 cursor-pointer"
        >
          <Icon className="h-5 w-5" />
        </button>

        <button
          type="button"
          onClick={openAction}
          className="min-w-0 flex-1 text-start cursor-pointer"
        >
          <p className="text-xs font-extrabold uppercase tracking-wider text-[#2563EB] dark:text-[#FFA500] truncate">
            {alert.title}
          </p>
          <p className="text-sm font-semibold text-[#0F172A] dark:text-white line-clamp-2 mt-0.5">
            {displayBody}
          </p>
        </button>

        <div className="flex items-center gap-1 shrink-0">
          {primaryLink ? (
            <a
              href={primaryLink.url}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => setAlert(null)}
              className="min-h-[36px] inline-flex items-center gap-1 rounded-lg bg-[#2563EB] dark:bg-[#FFA500] px-2.5 py-1 text-xs font-bold text-[#FFFFFF] dark:text-[#0B0B0B] hover:opacity-90 whitespace-nowrap"
            >
              <ExternalLink className="h-3 w-3 shrink-0" />
              <span>{primaryLink.label}</span>
            </a>
          ) : (
            <button
              type="button"
              onClick={openAction}
              className="min-h-[36px] rounded-lg bg-[#EFF6FF] dark:bg-[#222222] px-2.5 py-1 text-xs font-bold text-[#2563EB] dark:text-[#FFA500] hover:opacity-90 cursor-pointer whitespace-nowrap"
            >
              {openLabel}
            </button>
          )}
          <button
            type="button"
            aria-label="Dismiss notification"
            onClick={() => setAlert(null)}
            className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-[#475569] dark:text-[#BDBDBD] hover:text-[#0F172A] dark:hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
