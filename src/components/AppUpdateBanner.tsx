import { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Download, RefreshCw, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { CURRENT_APP_VERSION, hasNewerAppVersion } from '../lib/appVersion';
import { normalizeMediaUrl } from '../lib/offlineAudio';
import { isSafeHttpUrl, isSupabaseConfigured, supabase } from '../lib/supabase';
import type { PlatformIdentitySettings } from '../types/database';

interface RemoteUpdateState {
  latestVersion: string;
  notes: string;
  apkUrl: string;
}

export function AppUpdateBanner({ onOpenInvite }: { onOpenInvite: () => void }) {
  const { lang } = useAuth();
  const [remoteUpdate, setRemoteUpdate] = useState<RemoteUpdateState | null>(null);
  const [swUpdateReady, setSwUpdateReady] = useState(false);
  const [dismissedKey, setDismissedKey] = useState<string>('');

  const applyPlatformIdentity = useCallback((val: Partial<PlatformIdentitySettings> | null | undefined) => {
    if (!val || typeof val !== 'object') return;
    const latestVersion = (val.latest_app_version || '').trim();
    const rawApkUrl = (val.android_apk_url || '').trim();
    const apkUrl = rawApkUrl && isSafeHttpUrl(rawApkUrl) ? normalizeMediaUrl(rawApkUrl) : '';
    const notes = (val.update_notes || '').trim();

    if (hasNewerAppVersion(latestVersion, CURRENT_APP_VERSION)) {
      setRemoteUpdate({ latestVersion, notes, apkUrl });
    } else {
      setRemoteUpdate(null);
    }
  }, []);

  useEffect(() => {
    let active = true;

    const onSwNeedRefresh = () => {
      setSwUpdateReady(true);
    };
    window.addEventListener('ht-sw-need-refresh', onSwNeedRefresh);

    if (!isSupabaseConfigured) {
      return () => {
        active = false;
        window.removeEventListener('ht-sw-need-refresh', onSwNeedRefresh);
      };
    }

    void supabase
      .from('application_settings')
      .select('value')
      .eq('key', 'platform_identity')
      .maybeSingle()
      .then(
        ({ data }) => {
          if (!active || !data?.value) return;
          applyPlatformIdentity(data.value as Partial<PlatformIdentitySettings>);
        },
        () => {
          // ignore network errors
        }
      );

    const channel = supabase
      .channel('ht-app-update-watch')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'application_settings',
          filter: 'key=eq.platform_identity',
        },
        (payload) => {
          const row = payload.new as { value?: Partial<PlatformIdentitySettings> } | null;
          if (row?.value) {
            applyPlatformIdentity(row.value);
          }
        }
      )
      .subscribe();

    return () => {
      active = false;
      window.removeEventListener('ht-sw-need-refresh', onSwNeedRefresh);
      void supabase.removeChannel(channel);
    };
  }, [applyPlatformIdentity]);

  const activeKey = swUpdateReady
    ? 'sw-ready'
    : remoteUpdate
      ? `ver-${remoteUpdate.latestVersion}`
      : '';

  if (!activeKey) return null;

  let storedDismissed = false;
  try {
    storedDismissed =
      typeof window !== 'undefined' &&
      sessionStorage.getItem(`ht_dismissed_update_${activeKey}`) === '1';
  } catch {
    storedDismissed = false;
  }
  const sessionDismissed = dismissedKey === activeKey || storedDismissed;

  if (sessionDismissed) return null;

  const dismissBanner = () => {
    setDismissedKey(activeKey);
    try {
      sessionStorage.setItem(`ht_dismissed_update_${activeKey}`, '1');
    } catch {
      // ignore storage errors
    }
  };

  const title = swUpdateReady
    ? lang === 'ha'
      ? 'Sabon Update Ya Sauka'
      : lang === 'ar'
        ? 'يتوفر تحديث جاهز للتطبيق'
        : 'App Update Ready'
    : lang === 'ha'
      ? `Sabon Update Ya Fito (v${remoteUpdate?.latestVersion})`
      : lang === 'ar'
        ? `يتوفر إصدار جديد (v${remoteUpdate?.latestVersion})`
        : `New Update Available (v${remoteUpdate?.latestVersion})`;

  const body = swUpdateReady
    ? lang === 'ha'
      ? 'An sauke sabon gyaran app din. Danna don sabunta shafin nan take.'
      : lang === 'ar'
        ? 'تم تحميل أحدث نسخة من التطبيق. اضغط للتحديث الآن.'
        : 'A newer version of Hanyar Tsira has downloaded. Reload now to apply it.'
    : remoteUpdate?.notes ||
      (lang === 'ha'
        ? 'Sabbin fasaloli da gyare-gyare sun fito. Sauke sabon APK din don samun dukkan sabbin abubuwa.'
        : lang === 'ar'
          ? 'تتوفر ميزات وإصلاحات جديدة. حمّل التحديث الأخير للاستفادة من كافة التحسينات.'
          : 'New features and improvements are ready. Download the latest APK version to update.');

  const banner = (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 top-[calc(3.85rem+env(safe-area-inset-top))] z-[94] flex justify-center px-3 sm:px-4"
    >
      <div className="pointer-events-auto ht-headup-drop w-full max-w-md rounded-2xl border border-[#BFDBFE] dark:border-[#FFA500]/50 bg-[#FFFFFF] dark:bg-[#171717] p-3.5 shadow-md space-y-2.5">
        <div className="flex items-start justify-between gap-2.5">
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1 rounded-md bg-[#EFF6FF] dark:bg-[#FFA500]/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#2563EB] dark:text-[#FFA500]">
                {swUpdateReady ? 'PWA' : `v${remoteUpdate?.latestVersion}`}
              </span>
              <p className="text-xs sm:text-sm font-bold text-[#0F172A] dark:text-[#FFFFFF] truncate">
                {title}
              </p>
            </div>
            <p className="text-xs text-[#475569] dark:text-[#BDBDBD] leading-relaxed">
              {body}
            </p>
          </div>
          <button
            type="button"
            onClick={dismissBanner}
            aria-label="Dismiss update notice"
            className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg text-[#475569] dark:text-[#BDBDBD] hover:text-[#0F172A] dark:hover:text-[#FFFFFF] shrink-0 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={dismissBanner}
            className="min-h-[36px] rounded-xl border border-[#DBEAFE] dark:border-[#333333] px-3 py-1.5 text-xs font-semibold text-[#475569] dark:text-[#BDBDBD] hover:text-[#0F172A] dark:hover:text-[#FFFFFF] cursor-pointer"
          >
            {lang === 'ha' ? 'Daga baya' : lang === 'ar' ? 'لاحقاً' : 'Later'}
          </button>

          {swUpdateReady ? (
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="min-h-[36px] inline-flex items-center gap-1.5 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] dark:bg-[#FFA500] dark:hover:bg-[#F28C00] px-3.5 py-1.5 text-xs font-bold text-[#FFFFFF] dark:text-[#0B0B0B] cursor-pointer"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>{lang === 'ha' ? 'Sabunta Yanzu' : lang === 'ar' ? 'تحديث الآن' : 'Update Now'}</span>
            </button>
          ) : remoteUpdate?.apkUrl ? (
            <a
              href={remoteUpdate.apkUrl}
              download="hanyar-tsira.apk"
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[36px] inline-flex items-center gap-1.5 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] dark:bg-[#FFA500] dark:hover:bg-[#F28C00] px-3.5 py-1.5 text-xs font-bold text-[#FFFFFF] dark:text-[#0B0B0B]"
            >
              <Download className="h-3.5 w-3.5" />
              <span>{lang === 'ha' ? 'Sauke Sabon APK' : lang === 'ar' ? 'تنزيل التحديث' : 'Download Update'}</span>
            </a>
          ) : (
            <button
              type="button"
              onClick={() => {
                dismissBanner();
                onOpenInvite();
              }}
              className="min-h-[36px] inline-flex items-center gap-1.5 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] dark:bg-[#FFA500] dark:hover:bg-[#F28C00] px-3.5 py-1.5 text-xs font-bold text-[#FFFFFF] dark:text-[#0B0B0B] cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              <span>{lang === 'ha' ? 'Dauko Sabon APK' : lang === 'ar' ? 'فتح التنزيل' : 'Get Update'}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(banner, document.body) : banner;
}
