import { useEffect, useState } from 'react';
import {
  Bell,
  Bookmark,
  BookOpen,
  Check,
  CheckCheck,
  ChevronDown,
  Copy,
  Download,
  ExternalLink,
  Film,
  Globe,
  HardDriveDownload,
  Headphones,
  HelpCircle,
  Loader2,
  Lock,
  Mail,
  Phone,
  Play,
  RefreshCw,
  Send,
  Shield,
  Smartphone,
  Sparkles,
  Trash2,
  Unlock,
  Youtube,
} from 'lucide-react';
import {
  getSplashSkippedPreference,
  setSplashSkippedPreference,
} from '../components/BismillahSplash';
import type { AppRoute } from '../components/Layout';
import { PWAInstallButton } from '../components/PWAInstallButton';
import { useAuth } from '../context/AuthContext';
import { usePlayer } from '../context/PlayerContext';
import {
  clearAllOfflineAudios,
  getSavedOfflineAudios,
  getTotalOfflineBytes,
  normalizeMediaUrl,
  type OfflineAudioEntry,
} from '../lib/offlineAudio';
import {
  emitLiveAlert,
  getPhoneNotificationPermission,
  isPhoneAlertsEnabled,
  isPhoneNotificationSupported,
  requestPhoneAlertPermission,
  setPhoneAlertsEnabledPreference,
  syncPhoneNotificationPermission,
} from '../lib/pushNotifications';
import { isDirectApkFileUrl, parseNotificationContent } from '../lib/notificationLinks';
import { formatDuration, formatFileSize, isSafeHttpUrl, isSupabaseConfigured, supabase } from '../lib/supabase';
import { resolveSocialVideoUrl } from '../lib/socialMedia';
import type {
  AudioItem,
  NotificationItem,
  PlatformIdentitySettings,
  Profile,
  ReelItem,
  UserPrivacySettings,
  VideoItem,
} from '../types/database';

const LOGO_SRC = `${import.meta.env.BASE_URL}assets/aistudio/file_000000001f8881f481ee4fc1ec94dfdd_a63df264.png`;

export function SettingsPage({ onNavigate }: { onNavigate?: (route: AppRoute) => void }) {
  const {
    user,
    isAdmin,
    adminRoleName,
    refreshProfile,
    updateAccountPassword,
    lang,
    setLang,
    theme,
    setTheme,
    t,
    pinRequired,
    refreshSecurityState,
    requireAuth,
  } = useAuth();
  const { autoSaveOffline, setAutoSaveOffline, offlineSavedIds, refreshOfflineState } = usePlayer();
  const [copiedSql, setCopiedSql] = useState(false);

  const [privacy, setPrivacy] = useState<UserPrivacySettings | null>(null);
  const [blockedUsers, setBlockedUsers] = useState<{ id: string; blocked: Profile | null }[]>([]);
  const [newPin, setNewPin] = useState('');
  const [pinMsg, setPinMsg] = useState<string | null>(null);
  const [accountPass, setAccountPass] = useState('');
  const [accountPassConfirm, setAccountPassConfirm] = useState('');
  const [accountPassSaving, setAccountPassSaving] = useState(false);
  const [accountPassMsg, setAccountPassMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [offlineCount, setOfflineCount] = useState(() => getSavedOfflineAudios().length);
  const [offlineBytes, setOfflineBytes] = useState(() => getTotalOfflineBytes());
  const [clearingOffline, setClearingOffline] = useState(false);
  const [phoneAlertsOn, setPhoneAlertsOn] = useState(() => isPhoneAlertsEnabled());
  const [notifPerm, setNotifPerm] = useState(() => getPhoneNotificationPermission());
  const [splashOnStartup, setSplashOnStartup] = useState(() => !getSplashSkippedPreference());

  useEffect(() => {
    setOfflineCount(getSavedOfflineAudios().length);
    setOfflineBytes(getTotalOfflineBytes());
  }, [offlineSavedIds]);

  useEffect(() => {
    void syncPhoneNotificationPermission().then((perm) => {
      setNotifPerm(perm);
      setPhoneAlertsOn(perm === 'granted' && isPhoneAlertsEnabled());
    });
  }, []);

  useEffect(() => {
    if (!user) return;
    Promise.all([
      supabase.from('user_privacy_settings').select('*').eq('user_id', user.id).maybeSingle(),
      supabase
        .from('blocked_users')
        .select('id, blocked:profiles!blocked_users_blocked_id_fkey(*)')
        .eq('blocker_id', user.id),
    ]).then(([privRes, blkRes]) => {
      if (privRes.data) setPrivacy(privRes.data as UserPrivacySettings);
      setBlockedUsers(
        ((blkRes.data || []) as unknown as { id: string; blocked: Profile | null }[]) || []
      );
    });
  }, [user]);

  const updatePrivacy = async (patch: Partial<UserPrivacySettings>) => {
    if (!user) return;
    const next = { ...(privacy || { user_id: user.id }), ...patch };
    setPrivacy(next as UserPrivacySettings);
    await supabase
      .from('user_privacy_settings')
      .upsert({ user_id: user.id, ...patch }, { onConflict: 'user_id' });
  };

  const handleSetPin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!requireAuth()) return;
    if (!/^\d{4,8}$/.test(newPin)) {
      setPinMsg('PIN must be 4 to 8 digits.');
      return;
    }
    const { error } = await supabase.rpc('set_application_pin', { p_pin: newPin });
    if (error) {
      setPinMsg(error.message);
    } else {
      setPinMsg('Application PIN saved.');
      setNewPin('');
      await refreshSecurityState();
    }
  };

  const handleDisablePin = async () => {
    await supabase.rpc('disable_application_pin');
    setPinMsg('PIN lock disabled.');
    await refreshSecurityState();
  };

  const handleUpdateAccountPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setAccountPassMsg(null);
    if (accountPass.length < 6) {
      setAccountPassMsg({ type: 'err', text: t.auth.passwordTooShort });
      return;
    }
    if (accountPass !== accountPassConfirm) {
      setAccountPassMsg({ type: 'err', text: t.auth.passwordMismatch });
      return;
    }
    setAccountPassSaving(true);
    const res = await updateAccountPassword(accountPass);
    setAccountPassSaving(false);
    if (res.error) {
      setAccountPassMsg({ type: 'err', text: res.error });
    } else {
      setAccountPass('');
      setAccountPassConfirm('');
      setAccountPassMsg({ type: 'ok', text: t.auth.passwordUpdatedMsg });
    }
  };

  return (
    <div className="max-w-3xl space-y-6">
      <h1 className="font-display text-2xl font-bold text-[#0F172A] dark:text-[#FFFFFF]">
        {t.settings.title}
      </h1>

      <PWAInstallButton variant="card" />

      {/* Language & Theme */}
      <section className="rounded-2xl border border-[#DBEAFE] dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#171717] p-5 space-y-4">
        <div className="space-y-2">
          <p className="text-xs font-bold uppercase tracking-wider text-[#2563EB] dark:text-[#FFA500]">
            {t.settings.languageLabel}
          </p>
          <div className="grid grid-cols-3 gap-2">
            {(
              [
                { id: 'en', label: 'English' },
                { id: 'ha', label: 'Hausa' },
                { id: 'ar', label: 'العربية' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setLang(opt.id)}
                className={`rounded-xl py-2.5 text-xs font-bold cursor-pointer ${
                  lang === opt.id
                    ? 'bg-[#2563EB] dark:bg-[#FFA500] text-[#FFFFFF] dark:text-[#0B0B0B]'
                    : 'border border-[#BFDBFE] dark:border-[#333333] text-[#475569] dark:text-[#BDBDBD] hover:border-[#2563EB] dark:hover:border-[#FFA500]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-2 pt-3 border-t border-[#DBEAFE] dark:border-[#333333]">
          <p className="text-xs font-bold uppercase tracking-wider text-[#2563EB] dark:text-[#FFA500]">
            {t.settings.themeLabel}
          </p>
          <div className="grid grid-cols-3 gap-2">
            {(
              [
                { id: 'dark', label: t.settings.dark },
                { id: 'light', label: t.settings.light },
                { id: 'system', label: t.settings.system },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setTheme(opt.id)}
                className={`rounded-xl py-2.5 text-xs font-bold cursor-pointer ${
                  theme === opt.id
                    ? 'bg-[#2563EB] dark:bg-[#FFA500] text-[#FFFFFF] dark:text-[#0B0B0B]'
                    : 'border border-[#BFDBFE] dark:border-[#333333] text-[#475569] dark:text-[#BDBDBD] hover:border-[#2563EB] dark:hover:border-[#FFA500]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Top-of-Phone Upload Notifications & Calligraphic Bismillah Intro */}
      <section className="rounded-2xl border border-[#DBEAFE] dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#171717] p-5 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-2.5 min-w-0">
            <Bell className="h-5 w-5 text-[#2563EB] dark:text-[#FFA500] shrink-0 mt-0.5" />
            <div className="space-y-1 min-w-0">
              <h2 className="text-sm font-bold text-[#0F172A] dark:text-[#FFFFFF]">
                {lang === 'ha'
                  ? 'Sanarwar Saman Waya (Upload Alerts)'
                  : lang === 'ar'
                    ? 'تنبيهات الإشعارات أعلى الهاتف'
                    : 'Phone Upload Notifications'}
              </h2>
              <p className="text-xs text-[#475569] dark:text-[#BDBDBD] leading-relaxed">
                {lang === 'ha'
                  ? 'Karbi sanarwa a saman wayarka kai tsaye duk lokacin da aka saka sabon karatu, bidiyo, ko tunatarwa.'
                  : lang === 'ar'
                    ? 'تلقَّ إشعارات فورية في أعلى هاتفك عند رفع أي درس أو فيديو جديد.'
                    : 'Receive top-of-phone notifications whenever new lectures, videos, reels, or reminders are uploaded.'}
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {notifPerm === 'granted' ? (
            <button
              type="button"
              onClick={() => {
                const next = !phoneAlertsOn;
                setPhoneAlertsEnabledPreference(next);
                setPhoneAlertsOn(next);
              }}
              className={`min-h-[40px] rounded-xl px-4 py-2 text-xs font-bold cursor-pointer ${
                phoneAlertsOn
                  ? 'bg-[#2563EB] dark:bg-[#FFA500] text-white dark:text-[#0B0B0B]'
                  : 'border border-[#BFDBFE] dark:border-[#333333] text-[#475569] dark:text-[#BDBDBD]'
              }`}
            >
              {phoneAlertsOn
                ? lang === 'ha'
                  ? 'An Kunna Sanarwa ✓'
                  : 'Alerts Active ✓'
                : lang === 'ha'
                  ? 'Kunna Sanarwa'
                  : 'Enable Alerts'}
            </button>
          ) : (
            <button
              type="button"
              onClick={async () => {
                const res = await requestPhoneAlertPermission(lang);
                setNotifPerm(res.permission);
                setPhoneAlertsOn(res.granted);
              }}
              className="min-h-[40px] rounded-xl bg-[#2563EB] dark:bg-[#FFA500] px-4 py-2 text-xs font-bold text-white dark:text-[#0B0B0B] cursor-pointer"
            >
              {lang === 'ha'
                ? 'Kunna Sanarwar Waya'
                : lang === 'ar'
                  ? 'تفعيل إشعارات الهاتف'
                  : 'Enable Phone Alerts'}
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              emitLiveAlert({
                id: `test-${Date.now()}`,
                kind: 'audio',
                title:
                  lang === 'ha'
                    ? 'Gwajin Sanarwar Hanyar Tsira'
                    : lang === 'ar'
                      ? 'تجربة إشعار طريق النجاة'
                      : 'Hanyar Tsira Alert Test',
                body:
                  lang === 'ha'
                    ? 'Haka sabuwar sanarwa za ta rika shigowa a saman wayarka!'
                    : 'New audio & video uploads will alert right here!',
              });
            }}
            className="min-h-[40px] rounded-xl border border-[#BFDBFE] dark:border-[#333333] px-3.5 py-2 text-xs font-semibold text-[#2563EB] dark:text-[#FFA500] hover:border-[#2563EB] dark:hover:border-[#FFA500] cursor-pointer"
          >
            {lang === 'ha' ? 'Gwada Sanarwa' : lang === 'ar' ? 'تجربة الإشعار' : 'Send Test Alert'}
          </button>

          {notifPerm === 'denied' && (
            <span className="text-[11px] font-medium text-[#DC2626] dark:text-[#FFA500]">
              {lang === 'ha'
                ? 'An hana izinin sanarwa a waya — shiga Settings -> Apps -> Hanyar Tsira -> Notifications don kunnawa.'
                : lang === 'ar'
                  ? 'تم حظر الإشعارات في إعدادات الجهاز — فعّلها من إعدادات التطبيق في هاتفك.'
                  : 'Notifications blocked in device settings. Open Phone Settings -> Apps -> Hanyar Tsira -> Notifications to allow.'}
            </span>
          )}

          {!isPhoneNotificationSupported() && (
            <span className="text-[11px] text-[#64748B] dark:text-[#BDBDBD]">
              {lang === 'ha'
                ? 'Sanarwar cikin manhaja na aiki ko da babu goyon bayan OS.'
                : 'In-app heads-up banners stay active.'}
            </span>
          )}
        </div>

        <div className="pt-3 border-t border-[#DBEAFE] dark:border-[#333333] flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-0.5">
            <p className="text-xs font-bold text-[#0F172A] dark:text-white">
              {lang === 'ha'
                ? 'Rubutun Bismillah a Farko (Splash Screen)'
                : lang === 'ar'
                  ? 'شاشة البسملة عند فتح التطبيق'
                  : 'Calligraphic Bismillah Intro'}
            </p>
            <p className="text-[11px] text-[#475569] dark:text-[#BDBDBD]">
              {lang === 'ha'
                ? 'Nuna rubutun Bismillah mai motsi yayin bude manhaja'
                : 'Show handwritten Bismillah animation on launch'}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.dispatchEvent(new Event('ht-replay-splash'))}
              className="min-h-[36px] rounded-lg border border-[#BFDBFE] dark:border-[#333333] px-3 py-1 text-xs font-semibold text-[#2563EB] dark:text-[#FFA500] cursor-pointer"
            >
              {lang === 'ha' ? 'Sake Kallo' : lang === 'ar' ? 'إعادة العرض' : 'Replay'}
            </button>
            <button
              type="button"
              role="switch"
              aria-checked={splashOnStartup}
              onClick={() => {
                const next = !splashOnStartup;
                setSplashOnStartup(next);
                setSplashSkippedPreference(!next);
              }}
              className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
                splashOnStartup ? 'bg-[#2563EB] dark:bg-[#FFA500]' : 'bg-[#CBD5E1] dark:bg-[#333333]'
              }`}
            >
              <span
                className={`inline-block h-5 w-5 rounded-full bg-white dark:bg-[#0B0B0B] shadow transition-transform ${
                  splashOnStartup ? 'translate-x-6 rtl:-translate-x-6' : 'translate-x-1 rtl:-translate-x-1'
                }`}
              />
            </button>
          </div>
        </div>
      </section>

      {/* Offline Audio Storage — Available for everyone (guests and signed-in users) */}
      <section className="rounded-2xl border border-[#DBEAFE] dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#171717] p-5 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-2.5 min-w-0">
            <HardDriveDownload className="h-5 w-5 text-[#2563EB] dark:text-[#FFA500] shrink-0 mt-0.5" />
            <div className="space-y-1 min-w-0">
              <h2 className="text-sm font-bold text-[#0F172A] dark:text-[#FFFFFF]">
                {t.settings.offlineAudioTitle}
              </h2>
              <p className="text-xs text-[#475569] dark:text-[#BDBDBD] leading-relaxed">
                {t.settings.offlineAudioDesc}
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between gap-3 rounded-xl border border-[#DBEAFE] dark:border-[#333333] bg-[#F8FAFC] dark:bg-[#0B0B0B] p-3.5">
          <div className="min-w-0 flex-1 space-y-0.5">
            <p className="text-sm font-bold text-[#0F172A] dark:text-[#FFFFFF]">
              {t.settings.autoSaveOfflineLabel}
            </p>
            <p className="text-xs text-[#475569] dark:text-[#BDBDBD]">
              {t.settings.autoSaveOfflineHint}
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={autoSaveOffline}
            aria-label={t.settings.autoSaveOfflineLabel}
            onClick={() => setAutoSaveOffline(!autoSaveOffline)}
            className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
              autoSaveOffline
                ? 'bg-[#2563EB] dark:bg-[#FFA500]'
                : 'bg-[#CBD5E1] dark:bg-[#333333]'
            }`}
          >
            <span
              className={`inline-block h-5 w-5 rounded-full bg-[#FFFFFF] dark:bg-[#0B0B0B] shadow transition-transform ${
                autoSaveOffline ? 'translate-x-6 rtl:-translate-x-6' : 'translate-x-1 rtl:-translate-x-1'
              }`}
            />
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <p className="text-xs font-medium text-[#475569] dark:text-[#BDBDBD] tabular-nums">
            {t.settings.savedAudiosCount}:{' '}
            <strong className="text-[#0F172A] dark:text-[#FFFFFF]">{offlineCount}</strong>
            {offlineBytes > 0 ? ` (${formatFileSize(offlineBytes)})` : ''}
          </p>
          <div className="flex flex-wrap items-center gap-2">
            {onNavigate && (
              <button
                type="button"
                onClick={() => onNavigate('downloads')}
                className="min-h-[38px] rounded-lg border border-[#BFDBFE] dark:border-[#333333] px-3 py-1.5 text-xs font-semibold text-[#2563EB] dark:text-[#FFA500] hover:border-[#2563EB] dark:hover:border-[#FFA500] cursor-pointer"
              >
                {t.nav.downloads}
              </button>
            )}
            {offlineCount > 0 && (
              <button
                type="button"
                disabled={clearingOffline}
                onClick={async () => {
                  setClearingOffline(true);
                  await clearAllOfflineAudios();
                  refreshOfflineState();
                  setOfflineCount(0);
                  setOfflineBytes(0);
                  setClearingOffline(false);
                }}
                className="min-h-[38px] inline-flex items-center gap-1.5 rounded-lg border border-red-200 dark:border-red-900/50 bg-red-50 dark:bg-red-950/30 px-3 py-1.5 text-xs font-semibold text-red-700 dark:text-red-300 cursor-pointer disabled:opacity-50"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>{t.settings.clearOfflineCache}</span>
              </button>
            )}
          </div>
        </div>
      </section>

      {!user && (
        <section className="rounded-2xl border border-[#DBEAFE] dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#171717] p-5 flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Shield className="h-4 w-4 text-[#2563EB] dark:text-[#FFA500]" />
              <h2 className="text-sm font-bold text-[#0F172A] dark:text-[#FFFFFF]">
                {t.nav.admin} & {t.settings.privacyTitle}
              </h2>
            </div>
            <p className="text-xs text-[#475569] dark:text-[#BDBDBD]">
              {t.auth.signInRequiredDesc}
            </p>
          </div>
          <button
            type="button"
            onClick={() => requireAuth()}
            className="rounded-xl bg-[#2563EB] dark:bg-[#FFA500] px-4 py-2 text-xs font-bold text-[#FFFFFF] dark:text-[#0B0B0B] hover:bg-[#1D4ED8] dark:hover:bg-[#F28C00] cursor-pointer"
          >
            {t.nav.signIn}
          </button>
        </section>
      )}

      {user && (
        <>
          {/* Account Update & Password */}
          <section className="rounded-2xl border border-[#DBEAFE] dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#171717] p-5 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="space-y-1 min-w-0">
                <div className="flex items-center gap-2">
                  <Mail className="h-4 w-4 text-[#2563EB] dark:text-[#FFA500]" />
                  <h2 className="text-sm font-bold text-[#0F172A] dark:text-[#FFFFFF]">
                    {t.settings.accountTitle}
                  </h2>
                </div>
                <p className="text-xs text-[#475569] dark:text-[#BDBDBD] leading-relaxed">
                  {t.settings.accountDesc}
                </p>
                {user.email && (
                  <p className="text-xs text-[#0F172A] dark:text-[#FFFFFF] pt-1">
                    <span className="text-[#475569] dark:text-[#BDBDBD]">{t.settings.signedInAs}: </span>
                    <strong className="font-mono">{user.email}</strong>
                  </p>
                )}
              </div>
              {onNavigate && (
                <button
                  type="button"
                  onClick={() => onNavigate('profile')}
                  className="min-h-[40px] rounded-xl border border-[#BFDBFE] dark:border-[#333333] bg-[#EFF6FF] dark:bg-[#0B0B0B] px-3.5 py-2 text-xs font-bold text-[#2563EB] dark:text-[#FFA500] hover:border-[#2563EB] dark:hover:border-[#FFA500] cursor-pointer"
                >
                  {t.settings.editProfileBtn}
                </button>
              )}
            </div>

            <form onSubmit={handleUpdateAccountPassword} className="space-y-2.5 pt-2 border-t border-[#DBEAFE] dark:border-[#262626]">
              <p className="text-xs font-semibold text-[#0F172A] dark:text-[#FFFFFF]">
                {t.settings.newPasswordLabel}
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input
                  type="password"
                  minLength={6}
                  autoComplete="new-password"
                  value={accountPass}
                  onChange={(e) => setAccountPass(e.target.value)}
                  placeholder={t.auth.passwordPlaceholder}
                  className="w-full min-h-[44px] rounded-xl border border-[#BFDBFE] dark:border-[#333333] bg-[#F8FAFC] dark:bg-[#0B0B0B] px-3.5 py-2 text-base sm:text-sm text-[#0F172A] dark:text-[#FFFFFF] focus:border-[#2563EB] dark:focus:border-[#FFA500] focus:outline-none"
                />
                <input
                  type="password"
                  minLength={6}
                  autoComplete="new-password"
                  value={accountPassConfirm}
                  onChange={(e) => setAccountPassConfirm(e.target.value)}
                  placeholder={t.auth.confirmPasswordLabel}
                  className="w-full min-h-[44px] rounded-xl border border-[#BFDBFE] dark:border-[#333333] bg-[#F8FAFC] dark:bg-[#0B0B0B] px-3.5 py-2 text-base sm:text-sm text-[#0F172A] dark:text-[#FFFFFF] focus:border-[#2563EB] dark:focus:border-[#FFA500] focus:outline-none"
                />
              </div>
              {accountPassMsg && (
                <p
                  className={`text-xs font-semibold ${
                    accountPassMsg.type === 'err'
                      ? 'text-red-600 dark:text-red-400'
                      : 'text-[#2563EB] dark:text-[#FFA500]'
                  }`}
                >
                  {accountPassMsg.text}
                </p>
              )}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] text-[#64748B] dark:text-[#9E9E9E]">
                  {t.settings.accountUpdateTip}
                </span>
                <button
                  type="submit"
                  disabled={accountPassSaving || !accountPass}
                  className="min-h-[40px] rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] dark:bg-[#FFA500] dark:hover:bg-[#F28C00] px-4 py-2 text-xs font-bold text-[#FFFFFF] dark:text-[#0B0B0B] disabled:opacity-50 cursor-pointer"
                >
                  {accountPassSaving ? '...' : t.settings.updatePasswordBtn}
                </button>
              </div>
            </form>
          </section>

          {/* Privacy */}
          <section className="rounded-2xl border border-[#DBEAFE] dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#171717] p-5 space-y-4">
            <h2 className="text-sm font-bold text-[#0F172A] dark:text-[#FFFFFF]">
              {t.settings.privacyTitle}
            </h2>
            <label className="flex items-center justify-between text-sm text-[#0F172A] dark:text-[#FFFFFF]">
              <span>{t.settings.privateAccount}</span>
              <input
                type="checkbox"
                checked={Boolean(privacy?.is_private_account)}
                onChange={(e) => void updatePrivacy({ is_private_account: e.target.checked })}
                className="h-4 w-4 accent-[#2563EB] dark:accent-[#FFA500]"
              />
            </label>
            <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-[#0F172A] dark:text-[#FFFFFF]">
              <span>{t.settings.allowDmFrom}</span>
              <select
                value={privacy?.allow_direct_messages || 'everyone'}
                onChange={(e) =>
                  void updatePrivacy({
                    allow_direct_messages: e.target.value as 'everyone' | 'followers' | 'nobody',
                  })
                }
                className="rounded-lg border border-[#BFDBFE] dark:border-[#333333] bg-[#EFF6FF] dark:bg-[#0B0B0B] px-3 py-1.5 text-xs text-[#0F172A] dark:text-[#FFFFFF]"
              >
                <option value="everyone">{t.settings.everyone}</option>
                <option value="followers">{t.settings.followersOnly}</option>
                <option value="nobody">{t.settings.nobody}</option>
              </select>
            </div>
          </section>

          {/* Application PIN */}
          <section className="rounded-2xl border border-[#DBEAFE] dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#171717] p-5 space-y-4">
            <div className="flex items-center gap-2">
              <Lock className="h-4 w-4 text-[#2563EB] dark:text-[#FFA500]" />
              <h2 className="text-sm font-bold text-[#0F172A] dark:text-[#FFFFFF]">
                {t.settings.pinTitle}
              </h2>
            </div>
            <p className="text-xs text-[#475569] dark:text-[#BDBDBD]">{t.settings.pinDesc}</p>
            <form onSubmit={handleSetPin} className="flex flex-wrap gap-2 min-w-0">
              <input
                type="password"
                size={1}
                inputMode="numeric"
                maxLength={8}
                value={newPin}
                onChange={(e) => setNewPin(e.target.value.replace(/\D/g, ''))}
                placeholder={t.settings.enterNewPin}
                className="w-full max-w-full sm:w-auto sm:flex-1 min-w-0 rounded-xl border border-[#BFDBFE] dark:border-[#333333] bg-[#F8FAFC] dark:bg-[#0B0B0B] px-3.5 py-2 text-sm font-mono text-[#0F172A] dark:text-[#FFFFFF] focus:border-[#2563EB] dark:focus:border-[#FFA500] focus:outline-none"
              />
              <button
                type="submit"
                className="rounded-xl bg-[#2563EB] dark:bg-[#FFA500] px-4 py-2 text-xs font-bold text-[#FFFFFF] dark:text-[#0B0B0B] hover:bg-[#1D4ED8] dark:hover:bg-[#F28C00] cursor-pointer"
              >
                {t.settings.enablePin}
              </button>
              {pinRequired && (
                <button
                  type="button"
                  onClick={() => void handleDisablePin()}
                  className="inline-flex items-center gap-1 rounded-xl border border-[#BFDBFE] dark:border-[#333333] px-4 py-2 text-xs font-bold text-[#475569] dark:text-[#BDBDBD] hover:text-[#2563EB] dark:hover:text-[#FFA500] cursor-pointer"
                >
                  <Unlock className="h-3.5 w-3.5" />
                  <span>{t.settings.disablePin}</span>
                </button>
              )}
            </form>
            {pinMsg && <p className="text-xs font-medium text-[#2563EB] dark:text-[#FFA500]">{pinMsg}</p>}
          </section>

          {/* Blocked Users */}
          <section className="rounded-2xl border border-[#DBEAFE] dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#171717] p-5 space-y-3">
            <h2 className="text-sm font-bold text-[#0F172A] dark:text-[#FFFFFF]">
              {t.settings.blockedUsersTitle}
            </h2>
            {blockedUsers.length === 0 ? (
              <p className="text-xs text-[#475569] dark:text-[#BDBDBD]">
                {t.settings.noBlockedUsers}
              </p>
            ) : (
              blockedUsers.map((row) => (
                <div key={row.id} className="flex items-center justify-between text-sm text-[#0F172A] dark:text-[#FFFFFF]">
                  <span>{row.blocked?.full_name || row.blocked?.username || 'Blocked user'}</span>
                  <button
                    type="button"
                    onClick={async () => {
                      await supabase.from('blocked_users').delete().eq('id', row.id);
                      setBlockedUsers((prev) => prev.filter((b) => b.id !== row.id));
                    }}
                    className="text-xs font-bold text-[#2563EB] dark:text-[#FFA500] cursor-pointer"
                  >
                    {t.social.unblockUser}
                  </button>
                </div>
              ))
            )}
          </section>

          {/* Administrator Status */}
          <section className="rounded-2xl border border-[#DBEAFE] dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#171717] p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Shield className="h-4 w-4 text-[#2563EB] dark:text-[#FFA500]" />
                <h2 className="text-sm font-bold text-[#0F172A] dark:text-[#FFFFFF]">
                  {t.nav.admin}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => void refreshProfile()}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#2563EB] dark:text-[#FFA500] hover:underline cursor-pointer"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>Refresh</span>
              </button>
            </div>
            {isAdmin ? (
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs text-[#475569] dark:text-[#BDBDBD]">
                  Active role: <strong className="text-[#2563EB] dark:text-[#FFA500]">{adminRoleName || 'admin'}</strong>
                </p>
                {onNavigate && (
                  <button
                    type="button"
                    onClick={() => onNavigate('admin')}
                    className="rounded-xl bg-[#2563EB] dark:bg-[#FFA500] px-4 py-2 text-xs font-bold text-[#FFFFFF] dark:text-[#0B0B0B] hover:bg-[#1D4ED8] dark:hover:bg-[#F28C00] cursor-pointer"
                  >
                    {t.nav.admin}
                  </button>
                )}
              </div>
            ) : (
              <div className="space-y-2">
                <p className="text-xs text-[#475569] dark:text-[#BDBDBD]">
                  To activate your Super Admin account, run this once in Supabase SQL Editor, then click Refresh:
                </p>
                <pre className="w-full max-w-full overflow-x-auto whitespace-pre-wrap break-all sm:whitespace-pre rounded-xl border border-[#BFDBFE] dark:border-[#333333] bg-[#EFF6FF] dark:bg-[#0B0B0B] p-3 text-[11px] font-mono text-[#1D4ED8] dark:text-[#FFA500]">
                  {`INSERT INTO public.admin_users (user_id, admin_role_id, is_active)\nSELECT '${user.id}', id, true FROM public.admin_roles WHERE name = 'super_admin'\nON CONFLICT (user_id) DO UPDATE SET admin_role_id = EXCLUDED.admin_role_id, is_active = true;`}
                </pre>
                <button
                  type="button"
                  onClick={() => {
                    const sql = `INSERT INTO public.admin_users (user_id, admin_role_id, is_active)\nSELECT '${user.id}', id, true FROM public.admin_roles WHERE name = 'super_admin'\nON CONFLICT (user_id) DO UPDATE SET admin_role_id = EXCLUDED.admin_role_id, is_active = true;`;
                    void navigator.clipboard?.writeText(sql);
                    setCopiedSql(true);
                    window.setTimeout(() => setCopiedSql(false), 1500);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#BFDBFE] dark:border-[#333333] px-3 py-1.5 text-xs font-semibold text-[#0F172A] dark:text-[#FFFFFF] hover:border-[#2563EB] dark:hover:border-[#FFA500] cursor-pointer"
                >
                  {copiedSql ? <Check className="h-3.5 w-3.5 text-[#2563EB] dark:text-[#FFA500]" /> : <Copy className="h-3.5 w-3.5 text-[#2563EB] dark:text-[#FFA500]" />}
                  <span>{copiedSql ? 'Copied SQL' : 'Copy Admin SQL'}</span>
                </button>
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}

export function NotificationsPage() {
  const { user, isAdmin, adminRoleName, hasAdminPermission, lang, t, refreshCounts } = useAuth();
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [alertsOn, setAlertsOn] = useState(() => isPhoneAlertsEnabled());
  const [alertFeedback, setAlertFeedback] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [configuredApkUrl, setConfiguredApkUrl] = useState<string>(() => {
    const envUrl = (import.meta.env.VITE_ANDROID_APK_URL as string | undefined)?.trim() || '';
    return envUrl && isSafeHttpUrl(envUrl) ? normalizeMediaUrl(envUrl) : '';
  });

  const canManageBroadcasts = Boolean(
    isAdmin && (adminRoleName === 'super_admin' || hasAdminPermission('broadcasts'))
  );

  useEffect(() => {
    void syncPhoneNotificationPermission().then((perm) => {
      setAlertsOn(perm === 'granted' && isPhoneAlertsEnabled());
    });
  }, []);

  useEffect(() => {
    if (!isSupabaseConfigured) return;
    let active = true;
    void supabase
      .from('application_settings')
      .select('value')
      .eq('key', 'platform_identity')
      .maybeSingle()
      .then(
        ({ data }) => {
          if (!active || !data?.value || typeof data.value !== 'object') return;
          const val = data.value as Partial<PlatformIdentitySettings>;
          const rawUrl = (val.android_apk_url || '').trim();
          if (rawUrl && isSafeHttpUrl(rawUrl)) {
            setConfiguredApkUrl(normalizeMediaUrl(rawUrl));
          }
        },
        () => {
          // ignore network errors
        }
      );
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!user) {
      setLoading(false);
      return;
    }
    let active = true;
    void supabase
      .from('notifications')
      .select('*, actor:profiles!notifications_actor_id_fkey(*)')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .limit(50)
      .then(
        ({ data }) => {
          if (!active) return;
          setItems((data as NotificationItem[]) || []);
          setLoading(false);
        },
        () => {
          if (active) setLoading(false);
        }
      );
    return () => {
      active = false;
    };
  }, [user]);

  const markAsRead = async (n: NotificationItem) => {
    if (n.is_read) return;
    await supabase
      .from('notifications')
      .update({ is_read: true, read_at: new Date().toISOString() })
      .eq('id', n.id);
    setItems((prev) => prev.map((x) => (x.id === n.id ? { ...x, is_read: true } : x)));
    await refreshCounts();
  };

  const markAllRead = async () => {
    if (!user) return;
    await supabase
      .from('notifications')
      .update({ is_read: true, read_at: new Date().toISOString() })
      .eq('user_id', user.id)
      .eq('is_read', false);
    setItems((prev) => prev.map((n) => ({ ...n, is_read: true })));
    await refreshCounts();
  };

  const deleteNotification = async (n: NotificationItem, deleteForAll = false) => {
    if (!user) return;
    setDeletingId(n.id);
    setAlertFeedback(null);

    try {
      if (deleteForAll && canManageBroadcasts && n.entity_type === 'broadcast' && n.entity_id) {
        const { error: nErr } = await supabase
          .from('notifications')
          .delete()
          .eq('entity_type', 'broadcast')
          .eq('entity_id', n.entity_id);
        if (nErr) throw nErr;

        await supabase
          .from('notification_broadcasts')
          .delete()
          .eq('id', n.entity_id);

        setItems((prev) =>
          prev.filter(
            (x) => !(x.entity_type === 'broadcast' && x.entity_id === n.entity_id) && x.id !== n.id
          )
        );
        setAlertFeedback(
          lang === 'ha'
            ? 'An goge wannan sanarwa ga dukkan masu amfani.'
            : lang === 'ar'
              ? 'تم حذف هذا الإشعار لجميع المستخدمين.'
              : 'Notification deleted for all users.'
        );
      } else {
        const { error } = await supabase.from('notifications').delete().eq('id', n.id);
        if (error) throw error;
        setItems((prev) => prev.filter((x) => x.id !== n.id));
      }
      setConfirmDeleteId(null);
      await refreshCounts();
    } catch (err) {
      setAlertFeedback(
        err instanceof Error
          ? err.message
          : lang === 'ha'
            ? 'An kasa goge sanarwar.'
            : 'Unable to delete notification.'
      );
    } finally {
      setDeletingId(null);
    }
  };

  const defaultOpenLinkText =
    lang === 'ha' ? 'Bude Link' : lang === 'ar' ? 'فتح الرابط' : 'Open Link';
  const defaultApkDownloadText =
    lang === 'ha'
      ? 'Sauke Sabon App'
      : lang === 'ar'
        ? 'تنزيل التطبيق مباشرة'
        : 'Download App';

  return (
    <div className="max-w-3xl space-y-4">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <h1 className="font-display text-2xl font-bold text-[#0F172A] dark:text-[#FFFFFF]">
          {t.social.notificationsTitle}
        </h1>
        <div className="flex items-center gap-2">
          {!alertsOn && (
            <button
              type="button"
              onClick={async () => {
                setAlertFeedback(null);
                const res = await requestPhoneAlertPermission(lang);
                setAlertsOn(res.granted);
                if (res.granted) {
                  setAlertFeedback(
                    lang === 'ha'
                      ? 'An kunna sanarwar waya yanzu.'
                      : lang === 'ar'
                        ? 'تم تفعيل إشعارات الهاتف بنجاح.'
                        : 'Phone notifications enabled.'
                  );
                } else if (res.permission === 'denied') {
                  setAlertFeedback(
                    lang === 'ha'
                      ? 'An hana izinin sanarwa a waya. Shiga Settings -> Apps -> Hanyar Tsira -> Notifications don kunnawa.'
                      : lang === 'ar'
                        ? 'تم رفض إذن الإشعارات. يرجى تفعيله من إعدادات التطبيق في الهاتف.'
                        : 'Notification permission is blocked in device settings. Enable it under Settings -> Apps -> Hanyar Tsira -> Notifications.'
                  );
                } else {
                  setAlertFeedback(
                    lang === 'ha'
                      ? 'Sanarwar cikin app tana aiki.'
                      : 'In-app alerts are active.'
                  );
                }
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#BFDBFE] dark:border-[#FFA500]/40 bg-[#EFF6FF] dark:bg-[#FFA500]/10 px-3.5 py-2 text-xs font-bold text-[#2563EB] dark:text-[#FFA500] cursor-pointer"
            >
              <Bell className="h-3.5 w-3.5" />
              <span>
                {lang === 'ha'
                  ? 'Kunna Sanarwar Waya'
                  : lang === 'ar'
                    ? 'تفعيل تنبيهات الهاتف'
                    : 'Enable Phone Alerts'}
              </span>
            </button>
          )}
          {items.some((n) => !n.is_read) && (
            <button
              type="button"
              onClick={() => void markAllRead()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#2563EB] dark:bg-[#FFA500] px-4 py-2 text-xs font-bold text-[#FFFFFF] dark:text-[#0B0B0B] cursor-pointer"
            >
              <CheckCheck className="h-4 w-4" />
              <span>{t.social.markAllRead}</span>
            </button>
          )}
        </div>
      </div>

      {alertFeedback && (
        <p className="rounded-xl border border-[#DBEAFE] dark:border-[#333333] bg-[#EFF6FF] dark:bg-[#171717] px-3.5 py-2 text-xs font-semibold text-[#2563EB] dark:text-[#FFA500]">
          {alertFeedback}
        </p>
      )}

      {loading ? (
        <p className="text-sm text-[#475569] dark:text-[#BDBDBD]">Loading notifications...</p>
      ) : items.length === 0 ? (
        <div className="rounded-2xl border border-[#DBEAFE] dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#171717] p-10 text-center space-y-2">
          <Bell className="h-8 w-8 text-[#2563EB] dark:text-[#FFA500] mx-auto" />
          <p className="text-sm text-[#475569] dark:text-[#BDBDBD]">{t.social.noNotifications}</p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {items.map((n) => {
            const parsed = parseNotificationContent(n.body, defaultOpenLinkText);
            const seenNormalizedUrls = new Set<string>();
            const resolvedActionLinks = parsed.actionLinks
              .map((lnk) => {
                const normalizedUrl = normalizeMediaUrl(lnk.url);
                const directApk = isDirectApkFileUrl(normalizedUrl);
                const isApk = lnk.isApkLink || directApk;
                const isGenericLabel =
                  !lnk.label ||
                  lnk.label === 'Open Link' ||
                  lnk.label === 'Bude Link' ||
                  lnk.label === 'فتح الرابط';
                return {
                  url: normalizedUrl,
                  label: isApk && isGenericLabel ? defaultApkDownloadText : lnk.label,
                  isApkLink: isApk,
                  isDirectFile: directApk,
                };
              })
              .filter((lnk) => {
                if (seenNormalizedUrls.has(lnk.url)) return false;
                seenNormalizedUrls.add(lnk.url);
                return true;
              });

            const mentionsAppUpdate =
              n.entity_type === 'broadcast' &&
              /(update|sabunta|sabon|apk|manhajar|version|download|app)/i.test(
                `${n.title} ${n.body || ''}`
              );
            if (
              configuredApkUrl &&
              isSafeHttpUrl(configuredApkUrl) &&
              mentionsAppUpdate &&
              !resolvedActionLinks.some((l) => l.isApkLink) &&
              !seenNormalizedUrls.has(configuredApkUrl)
            ) {
              resolvedActionLinks.unshift({
                url: configuredApkUrl,
                label: defaultApkDownloadText,
                isApkLink: true,
                isDirectFile: isDirectApkFileUrl(configuredApkUrl),
              });
            }

            const isBroadcastAdmin =
              canManageBroadcasts && n.entity_type === 'broadcast' && Boolean(n.entity_id);
            const isConfirming = confirmDeleteId === n.id;
            const isDeleting = deletingId === n.id;

            return (
              <div
                key={n.id}
                onClick={() => void markAsRead(n)}
                className={`w-full rounded-xl border p-4 text-start transition-colors cursor-pointer space-y-2.5 ${
                  n.is_read
                    ? 'border-[#DBEAFE] dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#171717]'
                    : 'border-[#2563EB] dark:border-[#FFA500] bg-[#EFF6FF] dark:bg-[#FFA500]/10'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-bold text-[#0F172A] dark:text-[#FFFFFF] break-words">
                      {n.title}
                    </p>
                    <p className="text-[11px] text-[#64748B] dark:text-[#9E9E9E] mt-0.5">
                      {new Date(n.created_at).toLocaleString()}
                    </p>
                  </div>

                  {!isConfirming ? (
                    <button
                      type="button"
                      disabled={isDeleting}
                      aria-label={lang === 'ha' ? 'Goge sanarwa' : 'Delete notification'}
                      title={lang === 'ha' ? 'Goge sanarwa' : 'Delete notification'}
                      onClick={(e) => {
                        e.stopPropagation();
                        if (isBroadcastAdmin) {
                          setConfirmDeleteId(n.id);
                        } else {
                          void deleteNotification(n, false);
                        }
                      }}
                      className="min-h-[34px] min-w-[34px] rounded-lg border border-[#DBEAFE] dark:border-[#333333] flex items-center justify-center text-[#64748B] dark:text-[#9E9E9E] hover:text-red-600 dark:hover:text-red-400 hover:border-red-300 dark:hover:border-red-800 shrink-0 cursor-pointer disabled:opacity-50"
                    >
                      {isDeleting ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Trash2 className="h-3.5 w-3.5" />
                      )}
                    </button>
                  ) : (
                    <div
                      onClick={(e) => e.stopPropagation()}
                      className="flex flex-wrap items-center justify-end gap-1.5 shrink-0"
                    >
                      <button
                        type="button"
                        disabled={isDeleting}
                        onClick={() => void deleteNotification(n, false)}
                        className="rounded-lg border border-[#CBD5E1] dark:border-[#333333] px-2.5 py-1 text-[11px] font-semibold text-[#0F172A] dark:text-[#FFFFFF] cursor-pointer disabled:opacity-50"
                      >
                        {lang === 'ha' ? 'A nawa' : lang === 'ar' ? 'لي فقط' : 'For me'}
                      </button>
                      <button
                        type="button"
                        disabled={isDeleting}
                        onClick={() => void deleteNotification(n, true)}
                        className="rounded-lg bg-red-600 hover:bg-red-700 px-2.5 py-1 text-[11px] font-bold text-white cursor-pointer disabled:opacity-50"
                      >
                        {isDeleting
                          ? '...'
                          : lang === 'ha'
                            ? 'Wa kowa'
                            : lang === 'ar'
                              ? 'للجميع'
                              : 'For everyone'}
                      </button>
                      <button
                        type="button"
                        disabled={isDeleting}
                        onClick={() => setConfirmDeleteId(null)}
                        className="rounded-lg px-2 py-1 text-[11px] font-semibold text-[#64748B] dark:text-[#9E9E9E] cursor-pointer"
                      >
                        {lang === 'ha' ? 'Soke' : lang === 'ar' ? 'إلغاء' : 'Cancel'}
                      </button>
                    </div>
                  )}
                </div>

                {parsed.segments.length > 0 && (
                  <p className="text-xs text-[#475569] dark:text-[#BDBDBD] leading-relaxed whitespace-pre-line break-words">
                    {parsed.segments.map((seg, idx) =>
                      seg.type === 'link' && seg.url ? (
                        <a
                          key={`${n.id}-seg-${idx}`}
                          href={seg.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={(e) => {
                            e.stopPropagation();
                            void markAsRead(n);
                          }}
                          className="font-semibold text-[#2563EB] dark:text-[#FFA500] underline break-all hover:opacity-85"
                        >
                          {seg.value}
                        </a>
                      ) : (
                        <span key={`${n.id}-seg-${idx}`}>{seg.value}</span>
                      )
                    )}
                  </p>
                )}

                {resolvedActionLinks.length > 0 && (
                  <div className="flex flex-wrap items-center gap-2 pt-0.5">
                    {resolvedActionLinks.map((lnk) => (
                      <a
                        key={`${n.id}-${lnk.url}`}
                        href={lnk.url}
                        download={lnk.isDirectFile ? 'Hanyar-Tsira.apk' : undefined}
                        target={lnk.isDirectFile ? undefined : '_blank'}
                        rel={lnk.isDirectFile ? undefined : 'noopener noreferrer'}
                        onClick={(e) => {
                          e.stopPropagation();
                          void markAsRead(n);
                        }}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] dark:bg-[#FFA500] dark:hover:bg-[#F28C00] px-3.5 py-2 text-xs font-bold text-[#FFFFFF] dark:text-[#0B0B0B]"
                      >
                        {lnk.isApkLink ? (
                          <Download className="h-3.5 w-3.5 shrink-0" />
                        ) : (
                          <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                        )}
                        <span>{lnk.label}</span>
                      </a>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function BookmarksAndDownloadsPage({
  mode,
  onSelectVideo,
}: {
  mode: 'bookmarks' | 'downloads';
  onSelectVideo: (videoId: string) => void;
}) {
  const { user, t } = useAuth();
  const {
    playAudio,
    offlineSavedIds,
    savingOfflineId,
    saveAudioForOffline,
    removeAudioFromOffline,
  } = usePlayer();
  const [offlineEntries, setOfflineEntries] = useState<OfflineAudioEntry[]>(() =>
    getSavedOfflineAudios()
  );
  const [audios, setAudios] = useState<AudioItem[]>([]);
  const [videos, setVideos] = useState<VideoItem[]>([]);
  const [reels, setReels] = useState<ReelItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setOfflineEntries(getSavedOfflineAudios());
  }, [offlineSavedIds]);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      if (mode === 'downloads') {
        const localSaved = getSavedOfflineAudios();
        if (active) setOfflineEntries(localSaved);

        if (!navigator.onLine) {
          if (active) {
            setAudios([]);
            setLoading(false);
          }
          return;
        }

        try {
          const { data } = await supabase
            .from('audios')
            .select('*, scholar:scholars(*)')
            .eq('is_published', true)
            .eq('is_downloadable', true)
            .order('published_at', { ascending: false })
            .limit(50);
          if (active) {
            setAudios((data as AudioItem[]) || []);
            setLoading(false);
          }
        } catch {
          if (active) {
            setAudios([]);
            setLoading(false);
          }
        }
        return;
      }

      if (!user) {
        setLoading(false);
        return;
      }
      const { data } = await supabase
        .from('bookmarks')
        .select('audio:audios(*, scholar:scholars(*)), video:videos(*, scholar:scholars(*)), reel:reels(*)')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false });
      if (!active) return;
      const rows = (data || []) as unknown as {
        audio: AudioItem | null;
        video: VideoItem | null;
        reel: ReelItem | null;
      }[];
      setAudios(rows.map((r) => r.audio).filter(Boolean) as AudioItem[]);
      setVideos(rows.map((r) => r.video).filter(Boolean) as VideoItem[]);
      setReels(rows.map((r) => r.reel).filter(Boolean) as ReelItem[]);
      setLoading(false);
    }
    void load();
    return () => {
      active = false;
    };
  }, [mode, user]);

  const offlineAudiosList = offlineEntries.map((e) => e.audio);

  return (
    <div className="space-y-6">
      <h1 className="font-display text-2xl font-bold text-[#0F172A] dark:text-[#FFFFFF]">
        {mode === 'bookmarks' ? t.nav.bookmarks : t.nav.downloads}
      </h1>

      {mode === 'downloads' && (
        <section className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-xs font-bold uppercase tracking-wider text-[#2563EB] dark:text-[#FFA500] flex items-center gap-1.5">
              <HardDriveDownload className="h-4 w-4" />
              <span>{t.settings.offlineSavedSectionTitle}</span>
            </h2>
            {offlineEntries.length > 0 && (
              <span className="text-xs font-mono tabular-nums text-[#475569] dark:text-[#BDBDBD]">
                {offlineEntries.length} ·{' '}
                {formatFileSize(
                  offlineEntries.reduce((sum, entry) => sum + (entry.byteSize || 0), 0)
                )}
              </span>
            )}
          </div>

          {offlineEntries.length === 0 ? (
            <div className="rounded-2xl border border-[#DBEAFE] dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#171717] p-6 text-center space-y-2">
              <HardDriveDownload className="h-7 w-7 text-[#2563EB] dark:text-[#FFA500] mx-auto" />
              <p className="text-xs sm:text-sm text-[#475569] dark:text-[#BDBDBD]">
                {t.settings.noOfflineSavedYet}
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {offlineEntries.map((entry) => {
                const a = entry.audio;
                return (
                  <div
                    key={a.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-[#BFDBFE] dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#171717] p-3.5 shadow-sm"
                  >
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <button
                        type="button"
                        onClick={() => playAudio(a, offlineAudiosList)}
                        aria-label={a.title}
                        className="h-11 w-11 rounded-full bg-[#2563EB] dark:bg-[#FFA500] text-[#FFFFFF] dark:text-[#0B0B0B] flex items-center justify-center shrink-0 cursor-pointer"
                      >
                        <Play className="h-4 w-4 fill-current ms-0.5" />
                      </button>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-bold text-[#0F172A] dark:text-[#FFFFFF]">
                          {a.title}
                        </p>
                        <p className="truncate text-xs text-[#475569] dark:text-[#BDBDBD] tabular-nums">
                          {a.scholar?.full_name || t.brandName} ·{' '}
                          {formatDuration(a.duration_seconds)}
                          {entry.byteSize > 0 ? ` · ${formatFileSize(entry.byteSize)}` : ''}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => void removeAudioFromOffline(a.id)}
                      aria-label="Remove offline audio"
                      className="min-h-[40px] min-w-[40px] shrink-0 flex items-center justify-center rounded-lg border border-[#DBEAFE] dark:border-[#333333] text-[#475569] dark:text-[#BDBDBD] hover:text-red-600 dark:hover:text-red-400 cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {loading ? (
        <p className="text-sm text-[#475569] dark:text-[#BDBDBD]">Loading...</p>
      ) : audios.length === 0 && videos.length === 0 && reels.length === 0 ? (
        mode === 'bookmarks' || offlineEntries.length === 0 ? (
          <div className="rounded-2xl border border-[#DBEAFE] dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#171717] p-10 text-center space-y-2">
            {mode === 'bookmarks' ? (
              <Bookmark className="h-8 w-8 text-[#2563EB] dark:text-[#FFA500] mx-auto" />
            ) : (
              <Download className="h-8 w-8 text-[#2563EB] dark:text-[#FFA500] mx-auto" />
            )}
            <p className="text-sm text-[#475569] dark:text-[#BDBDBD]">
              {mode === 'bookmarks' ? 'No bookmarked media yet.' : 'No downloadable audios published yet.'}
            </p>
          </div>
        ) : null
      ) : (
        <div className="space-y-4">
          {mode === 'downloads' && audios.length > 0 && (
            <h2 className="text-xs font-bold uppercase tracking-wider text-[#475569] dark:text-[#BDBDBD]">
              {t.settings.offlineDownloadSectionTitle}
            </h2>
          )}
          {audios.map((a) => {
            const isSaved = offlineSavedIds.has(a.id);
            const isSaving = savingOfflineId === a.id;
            return (
              <div
                key={a.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#DBEAFE] dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#171717] p-3.5"
              >
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <button
                    type="button"
                    onClick={() => playAudio(a, audios)}
                    className="h-10 w-10 rounded-full bg-[#2563EB] dark:bg-[#FFA500] text-[#FFFFFF] dark:text-[#0B0B0B] flex items-center justify-center shrink-0 cursor-pointer"
                  >
                    <Play className="h-4 w-4 fill-current" />
                  </button>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-bold text-[#0F172A] dark:text-[#FFFFFF]">{a.title}</p>
                    <p className="truncate text-xs text-[#475569] dark:text-[#BDBDBD] tabular-nums">
                      {a.scholar?.full_name || t.brandName} · {formatDuration(a.duration_seconds)}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={isSaving}
                    onClick={() =>
                      void (isSaved ? removeAudioFromOffline(a.id) : saveAudioForOffline(a))
                    }
                    className={`min-h-[38px] inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-bold cursor-pointer ${
                      isSaved
                        ? 'border-[#2563EB] dark:border-[#FFA500] bg-[#EFF6FF] dark:bg-[#FFA500]/15 text-[#2563EB] dark:text-[#FFA500]'
                        : 'border-[#DBEAFE] dark:border-[#333333] text-[#475569] dark:text-[#BDBDBD] hover:border-[#2563EB] dark:hover:border-[#FFA500]'
                    }`}
                  >
                    {isSaving ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : isSaved ? (
                      <Check className="h-3.5 w-3.5" />
                    ) : (
                      <HardDriveDownload className="h-3.5 w-3.5" />
                    )}
                    <span>{isSaved ? t.media.savedOffline : t.media.saveOffline}</span>
                  </button>
                  {a.is_downloadable && isSafeHttpUrl(normalizeMediaUrl(a.audio_url)) && (
                    <a
                      href={normalizeMediaUrl(a.audio_url)}
                      download
                      target="_blank"
                      rel="noreferrer"
                      className="min-h-[38px] inline-flex items-center gap-1 rounded-lg bg-[#2563EB] dark:bg-[#FFA500] px-3 py-1.5 text-xs font-bold text-[#FFFFFF] dark:text-[#0B0B0B]"
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>{t.media.download}</span>
                    </a>
                  )}
                </div>
              </div>
            );
          })}

          {videos.map((v) => (
            <button
              key={v.id}
              type="button"
              onClick={() => onSelectVideo(v.id)}
              className="w-full flex items-center justify-between gap-3 rounded-xl border border-[#DBEAFE] dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#171717] p-3.5 text-start hover:border-[#2563EB] dark:hover:border-[#FFA500] cursor-pointer"
            >
              <span className="min-w-0 flex-1 truncate text-sm font-bold text-[#0F172A] dark:text-[#FFFFFF]">{v.title}</span>
              <span className="shrink-0 text-xs font-mono tabular-nums text-[#475569] dark:text-[#BDBDBD]">
                {formatDuration(v.duration_seconds)}
              </span>
            </button>
          ))}

          {reels.length > 0 && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {reels.map((r) => {
                const resolved = resolveSocialVideoUrl(r.video_url);
                return (
                  <div
                    key={r.id}
                    className="relative aspect-[9/16] overflow-hidden rounded-xl border border-[#DBEAFE] dark:border-[#333333] bg-[#0B0B0B]"
                  >
                    {resolved.kind === 'direct' ? (
                      <video
                        src={resolved.src}
                        poster={r.thumbnail_url || undefined}
                        controls
                        playsInline
                        preload="metadata"
                        className="h-full w-full object-cover"
                      />
                    ) : resolved.kind === 'iframe' ? (
                      <>
                        <iframe
                          src={resolved.embedUrl}
                          title={r.caption || `${resolved.platform} Reel`}
                          loading="lazy"
                          allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
                          allowFullScreen
                          className="h-full w-full border-0"
                        />
                        {isSafeHttpUrl(resolved.originalUrl) && (
                          <a
                            href={resolved.originalUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="absolute top-2 start-2 inline-flex items-center gap-1 rounded-md bg-black/70 px-2 py-1 text-[10px] font-bold text-white hover:bg-black/90"
                          >
                            <ExternalLink className="h-3 w-3" />
                            <span>{resolved.platform}</span>
                          </a>
                        )}
                      </>
                    ) : (
                      <div className="h-full w-full flex flex-col items-center justify-center gap-2 p-3 text-center">
                        {r.thumbnail_url && (
                          <img
                            src={r.thumbnail_url}
                            alt={r.caption || 'Reel'}
                            className="absolute inset-0 h-full w-full object-cover opacity-35"
                          />
                        )}
                        <div className="relative z-10 flex flex-col items-center gap-2">
                          <span className="rounded-md bg-white/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">
                            {resolved.platform}
                          </span>
                          {isSafeHttpUrl(resolved.originalUrl) && (
                            <a
                              href={resolved.originalUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1.5 rounded-lg bg-[#FFA500] px-3 py-1.5 text-xs font-bold text-[#0B0B0B]"
                            >
                              <Play className="h-3.5 w-3.5 fill-current" />
                              <span>Watch</span>
                            </a>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export function HelpAndAboutPages({ mode }: { mode: 'help' | 'about' | 'privacy' | 'terms' }) {
  const { lang, t } = useAuth();
  const [identity, setIdentity] = useState<PlatformIdentitySettings | null>(null);
  const [openStep, setOpenStep] = useState<number | null>(0);

  useEffect(() => {
    if (mode !== 'about' && mode !== 'help') return;
    let active = true;
    supabase
      .from('application_settings')
      .select('value')
      .eq('key', 'platform_identity')
      .maybeSingle()
      .then(({ data }) => {
        if (!active || !data?.value || typeof data.value !== 'object') return;
        setIdentity(data.value as PlatformIdentitySettings);
      });
    return () => {
      active = false;
    };
  }, [mode]);

  const title =
    mode === 'help'
      ? t.nav.help
      : mode === 'about'
        ? t.nav.about
        : mode === 'privacy'
          ? lang === 'ha'
            ? 'Dokar Sirri (Privacy Policy)'
            : lang === 'ar'
              ? 'سياسة الخصوصية'
              : 'Privacy Policy'
          : lang === 'ha'
            ? 'Ka’idojin Amfani (Terms)'
            : lang === 'ar'
              ? 'شروط الاستخدام'
              : 'Terms of Service';

  const displayName = identity?.app_name?.trim() || t.brandName;
  const displayTagline = identity?.tagline?.trim() || t.tagline;
  const displayDescription =
    identity?.description?.trim() ||
    "Hanyar Tsira is a dedicated Islamic Da'awah media library and short-video social platform built to make authentic Quranic recitation, scholarly audio lectures, video series, and beneficial short reminders accessible in English, Hausa, and Arabic.";

  const hasContactOrLinks = Boolean(
    identity?.contact_email ||
      identity?.contact_phone ||
      (identity?.website_url && isSafeHttpUrl(identity.website_url)) ||
      (identity?.youtube_url && isSafeHttpUrl(identity.youtube_url)) ||
      (identity?.telegram_url && isSafeHttpUrl(identity.telegram_url))
  );

  return (
    <div className="max-w-3xl space-y-6">
      <div className="rounded-2xl border border-[#DBEAFE] dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#171717] p-5 sm:p-8 space-y-5 shadow-sm">
        <div className="flex flex-wrap items-center gap-3 sm:gap-4">
          <img src={LOGO_SRC} alt={displayName} className="h-16 w-auto object-contain shrink-0" />
          <div className="min-w-0 flex-1">
            <h1 className="font-display text-2xl font-bold text-[#0F172A] dark:text-[#FFFFFF]">
              {title}
            </h1>
            <p className="text-sm text-[#2563EB] dark:text-[#FFA500] font-semibold">
              {displayName} — {displayTagline}
            </p>
          </div>
        </div>

        {mode === 'about' ? (
          <div className="space-y-5 text-sm text-[#475569] dark:text-[#BDBDBD] leading-relaxed">
            <p className="whitespace-pre-line">{displayDescription}</p>

            {hasContactOrLinks && (
              <div className="space-y-3 pt-2 border-t border-[#DBEAFE] dark:border-[#333333]">
                <h2 className="text-xs font-bold uppercase tracking-wider text-[#2563EB] dark:text-[#FFA500]">
                  Contact &amp; Official Links
                </h2>
                <div className="grid gap-2.5 sm:grid-cols-2">
                  {identity?.contact_email && (
                    <a
                      href={`mailto:${identity.contact_email}`}
                      className="flex items-center gap-3 rounded-xl border border-[#DBEAFE] dark:border-[#333333] bg-[#F8FAFC] dark:bg-[#0B0B0B] p-3.5 hover:border-[#2563EB] dark:hover:border-[#FFA500] transition-colors min-w-0"
                    >
                      <span className="h-10 w-10 rounded-lg bg-[#EFF6FF] dark:bg-[#171717] border border-[#BFDBFE] dark:border-[#333333] flex items-center justify-center text-[#2563EB] dark:text-[#FFA500] shrink-0">
                        <Mail className="h-4 w-4" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="text-[11px] font-semibold text-[#64748B] dark:text-[#BDBDBD]">
                          Contact Email
                        </p>
                        <p className="truncate text-xs sm:text-sm font-bold text-[#0F172A] dark:text-[#FFFFFF]">
                          {identity.contact_email}
                        </p>
                      </div>
                    </a>
                  )}

                  {identity?.contact_phone && (
                    <a
                      href={`tel:${identity.contact_phone}`}
                      className="flex items-center gap-3 rounded-xl border border-[#DBEAFE] dark:border-[#333333] bg-[#F8FAFC] dark:bg-[#0B0B0B] p-3.5 hover:border-[#2563EB] dark:hover:border-[#FFA500] transition-colors min-w-0"
                    >
                      <span className="h-10 w-10 rounded-lg bg-[#EFF6FF] dark:bg-[#171717] border border-[#BFDBFE] dark:border-[#333333] flex items-center justify-center text-[#2563EB] dark:text-[#FFA500] shrink-0">
                        <Phone className="h-4 w-4" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="text-[11px] font-semibold text-[#64748B] dark:text-[#BDBDBD]">
                          Contact Phone
                        </p>
                        <p className="truncate text-xs sm:text-sm font-bold font-mono tabular-nums text-[#0F172A] dark:text-[#FFFFFF]">
                          {identity.contact_phone}
                        </p>
                      </div>
                    </a>
                  )}

                  {identity?.website_url && isSafeHttpUrl(identity.website_url) && (
                    <a
                      href={identity.website_url}
                      target="_blank"
                      rel="noreferrer"
                      className="flex items-center justify-between gap-3 rounded-xl border border-[#DBEAFE] dark:border-[#333333] bg-[#F8FAFC] dark:bg-[#0B0B0B] p-3.5 hover:border-[#2563EB] dark:hover:border-[#FFA500] transition-colors min-w-0"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="h-10 w-10 rounded-lg bg-[#EFF6FF] dark:bg-[#171717] border border-[#BFDBFE] dark:border-[#333333] flex items-center justify-center text-[#2563EB] dark:text-[#FFA500] shrink-0">
                          <Globe className="h-4 w-4" />
                        </span>
                        <div className="min-w-0">
                          <p className="text-[11px] font-semibold text-[#64748B] dark:text-[#BDBDBD]">
                            Website
                          </p>
                          <p className="truncate text-xs sm:text-sm font-bold text-[#0F172A] dark:text-[#FFFFFF]">
                            {identity.website_url.replace(/^https?:\/\//, '')}
                          </p>
                        </div>
                      </div>
                      <ExternalLink className="h-4 w-4 text-[#64748B] dark:text-[#BDBDBD] shrink-0" />
                    </a>
                  )}

                  {identity?.youtube_url && isSafeHttpUrl(identity.youtube_url) && (
                    <a
                      href={identity.youtube_url}
                      target="_blank"
                      rel="noreferrer"
                      className="flex items-center justify-between gap-3 rounded-xl border border-[#DBEAFE] dark:border-[#333333] bg-[#F8FAFC] dark:bg-[#0B0B0B] p-3.5 hover:border-[#2563EB] dark:hover:border-[#FFA500] transition-colors min-w-0"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="h-10 w-10 rounded-lg bg-[#EFF6FF] dark:bg-[#171717] border border-[#BFDBFE] dark:border-[#333333] flex items-center justify-center text-[#2563EB] dark:text-[#FFA500] shrink-0">
                          <Youtube className="h-4 w-4" />
                        </span>
                        <div className="min-w-0">
                          <p className="text-[11px] font-semibold text-[#64748B] dark:text-[#BDBDBD]">
                            YouTube Channel
                          </p>
                          <p className="truncate text-xs sm:text-sm font-bold text-[#0F172A] dark:text-[#FFFFFF]">
                            Watch on YouTube
                          </p>
                        </div>
                      </div>
                      <ExternalLink className="h-4 w-4 text-[#64748B] dark:text-[#BDBDBD] shrink-0" />
                    </a>
                  )}

                  {identity?.telegram_url && isSafeHttpUrl(identity.telegram_url) && (
                    <a
                      href={identity.telegram_url}
                      target="_blank"
                      rel="noreferrer"
                      className="flex items-center justify-between gap-3 rounded-xl border border-[#DBEAFE] dark:border-[#333333] bg-[#F8FAFC] dark:bg-[#0B0B0B] p-3.5 hover:border-[#2563EB] dark:hover:border-[#FFA500] transition-colors min-w-0"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="h-10 w-10 rounded-lg bg-[#EFF6FF] dark:bg-[#171717] border border-[#BFDBFE] dark:border-[#333333] flex items-center justify-center text-[#2563EB] dark:text-[#FFA500] shrink-0">
                          <Send className="h-4 w-4" />
                        </span>
                        <div className="min-w-0">
                          <p className="text-[11px] font-semibold text-[#64748B] dark:text-[#BDBDBD]">
                            Telegram
                          </p>
                          <p className="truncate text-xs sm:text-sm font-bold text-[#0F172A] dark:text-[#FFFFFF]">
                            Join Telegram Channel
                          </p>
                        </div>
                      </div>
                      <ExternalLink className="h-4 w-4 text-[#64748B] dark:text-[#BDBDBD] shrink-0" />
                    </a>
                  )}
                </div>
              </div>
            )}
          </div>
        ) : mode === 'privacy' ? (
          <div className="space-y-4 text-sm text-[#475569] dark:text-[#BDBDBD] leading-relaxed">
            <div className="space-y-1.5">
              <h2 className="text-sm font-bold text-[#0F172A] dark:text-[#FFFFFF]">
                1. Information We Collect
              </h2>
              <p>
                You can browse lectures, audios, videos, and Adhkar without creating an account.
                When you choose to sign in with Google, Hanyar Tsira receives your basic profile
                name, email address, and profile photo via Supabase Authentication solely to create
                and secure your account.
              </p>
            </div>
            <div className="space-y-1.5">
              <h2 className="text-sm font-bold text-[#0F172A] dark:text-[#FFFFFF]">
                2. User Content, Security &amp; Data Protection
              </h2>
              <p>
                Your reels, comments, bookmarks, playlists, and direct messages are transmitted over
                encrypted HTTPS and protected in Supabase with Row Level Security. We never sell or
                rent your personal data to third parties or advertisers.
              </p>
            </div>
            <div className="space-y-1.5">
              <h2 className="text-sm font-bold text-[#0F172A] dark:text-[#FFFFFF]">
                3. Content Moderation &amp; Safety
              </h2>
              <p>
                Users can report inappropriate reels or comments directly inside the app and block
                other users from profiles or settings. Reported content is reviewed by platform
                administrators.
              </p>
            </div>
            <div className="space-y-1.5">
              <h2 className="text-sm font-bold text-[#0F172A] dark:text-[#FFFFFF]">
                4. Account &amp; Data Deletion Requests
              </h2>
              <p>
                To request permanent deletion of your Hanyar Tsira account and all associated
                profile, reel, comment, bookmark, and message data, send an email from your
                registered address to{' '}
                <a
                  href="mailto:useemaipaint@gmail.com?subject=Hanyar%20Tsira%20Account%20Deletion%20Request"
                  className="font-semibold text-[#2563EB] dark:text-[#FFA500] underline"
                >
                  useemaipaint@gmail.com
                </a>
                . Verified requests are completed within 7 business days.
              </p>
            </div>
          </div>
        ) : mode === 'terms' ? (
          <div className="space-y-3 text-sm text-[#475569] dark:text-[#BDBDBD] leading-relaxed">
            <p>
              Hanyar Tsira is an Islamic educational media library and Da&apos;awah platform. Users
              agree to share respectful, lawful content and respect the intellectual rights of
              featured scholars and publishers.
            </p>
            <p>
              Administrators reserve the right to moderate reported content or suspend accounts
              that violate community standards.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="rounded-xl border border-[#BFDBFE] dark:border-[#FFA500]/30 bg-[#EFF6FF] dark:bg-[#FFA500]/10 p-4 space-y-1">
              <p className="text-xs font-bold uppercase tracking-wider text-[#2563EB] dark:text-[#FFA500]">
                {lang === 'ha'
                  ? 'Cikakken Jagorar Amfani da Hanyar Tsira'
                  : lang === 'ar'
                    ? 'الدليل الكامل لاستخدام تطبيق هانير تسيرا'
                    : 'Complete Step-by-Step Guide to Hanyar Tsira'}
              </p>
              <p className="text-xs sm:text-sm text-[#334155] dark:text-[#D4D4D4] leading-relaxed">
                {lang === 'ha'
                  ? 'Danna kowane sashe a ƙasa domin ganin bayani dalla-dalla cikin sauƙi yadda kowa zai fahimci yadda ake amfani da app ɗin.'
                  : lang === 'ar'
                    ? 'اضغط على أي قسم أدناه لقراءة شرح مبسّط وواضح لكل ميزة في التطبيق.'
                    : 'Tap any section below for simple, step-by-step instructions covering every part of the app.'}
              </p>
            </div>

            {(
              [
                {
                  Icon: HelpCircle,
                  title:
                    lang === 'ha'
                      ? '1. Fara Amfani & Shiga Asusu da Google'
                      : lang === 'ar'
                        ? '١. البداية وتسجيل الدخول بحساب Google'
                        : '1. Getting Started & Signing In with Google',
                  steps:
                    lang === 'ha'
                      ? [
                          'Zaka iya sauraron karatuttuka, karanta Al-Kur’ani, duba Lokutan Sallah da Tasbihi kyauta ba tare da ka buɗe asusu ba.',
                          'Domin yin Like, Comment, Ajiye Bookmarks, bin Malamai, aika saƙo (Messages), ko ɗora Reels: danna "Shiga / Sign In" a sama ka zaɓi Google.',
                          'Za ka iya canza harshe (Hausa, English, العربية) da yanayin haske/duhu (Light/Dark) a cikin Menu -> Saituna (Settings).',
                        ]
                      : lang === 'ar'
                        ? [
                            'يمكنك تصفح الدروس وقراءة القرآن ومعرفة مواقيت الصلاة والتسبيح بدون تسجيل دخول.',
                            'سجّل الدخول بحساب Google من أعلى الشاشة للتعليق والإعجاب ومتابعة العلماء وحفظ المفضلات وإرسال الرسائل ورفع المقاطع.',
                            'يمكنك تغيير اللغة (العربية / Hausa / English) والمظهر (داكن / فاتح) من الإعدادات.',
                          ]
                        : [
                            'Browse lectures, read the Qur’an, check Prayer Times, and use Tasbih immediately—no sign-in required.',
                            'Tap Sign In (top bar or Menu) with Google to like, comment, follow scholars, bookmark, message members, or post Da’awah reels.',
                            'Switch between English, Hausa, and Arabic or Light and Dark themes anytime in Menu -> Settings.',
                          ],
                },
                {
                  Icon: BookOpen,
                  title:
                    lang === 'ha'
                      ? '2. Karanta Al-Kur’ani (30 Juz / 60 Hizb) & Binciken Aya ko Sura'
                      : lang === 'ar'
                        ? '٢. قراءة القرآن الكريم (٣٠ جزءاً / ٦٠ حزباً) والبحث عن السور والآيات'
                        : '2. Reading the Full Qur’an (30 Juz / 60 Hizb) & Searching',
                  steps:
                    lang === 'ha'
                      ? [
                          'Danna "Karanta Al-Kur’ani" a saman shafi (Nav Bar) ko cikin Menu.',
                          'Zaɓi tsakanin Juzu’ai 30 (30 Juz), Hizbobi 60 (60 Hizb), ko Surori 114 sannan ka karanta cikin sahihin rubutun Uthmani mai cikakkun wasulla.',
                          'Don neman Sura ko Aya: rubuta sunan Sura (misali Bakara ko 36), ko lambar Sura da Aya (misali 2:255), ko kalmar da kake nema cikin akwatin bincike.',
                          'Za ka iya kunna Fassarar Hausa (Abubakar Gumi) ko Turanci, ƙara girman rubutu, danna sauraron tilawar kowace aya, ko ajiye Bookmark.',
                        ]
                      : lang === 'ar'
                        ? [
                            'اختر "قراءة القرآن" من الشريط العلوي أو القائمة الجانبية.',
                            'تنقّل بسهولة بين ٣٠ جزءاً أو ٦٠ حزباً أو ١١٤ سورة بالرسم العثماني الموثق بكامل الحركات.',
                            'للبحث السريع: اكتب اسم السورة أو رقمها أو رقم السورة والآية (مثل 2:255) أو أي كلمة ثم اضغط بحث.',
                            'يمكنك تكبير الخط أو إظهار الترجمة أو الاستماع لتلاوة الآيات آيةً بآية وحفظ المواضع في المفضلة.',
                          ]
                        : [
                            'Tap "Read Qur’an" from the navigation bar, Home quick strip, or left menu drawer.',
                            'Switch effortlessly between 30 Juz, 60 Hizb, or all 114 Surahs rendered in verified Uthmani script with complete vowel marks (Harakat).',
                            'Search by Surah name/number, direct verse reference (e.g. 2:255), or keyword across Hausa, English, or Arabic.',
                            'Toggle Hausa (Gumi) or English translation, switch to continuous Mushaf flow, resize Arabic text, bookmark Ayahs, or tap Listen to hear recitation.',
                          ],
                },
                {
                  Icon: Headphones,
                  title:
                    lang === 'ha'
                      ? '3. Sauraron Karatun Malamai, Littattafai & Ajiya Offline'
                      : lang === 'ar'
                        ? '٣. الاستماع للعلماء والكتب والحفظ دون إنترنت'
                        : '3. Listening to Scholars, Books & Offline Playback',
                  steps:
                    lang === 'ha'
                      ? [
                          'Buɗe "Malamai (Scholars)" ka zaɓi malami domin ganin dukkan Littattafai (Books) da lakcocinsa a tsare (1, 2, 3...).',
                          'Yayin sauraron sauti, ka danna ƙasan player domin ƙara gudu (1.25x, 1.5x, 2x), saita Sleep Timer, ko rubuta Bayanan Karatu (Notes) tare da lokacin da kake ciki.',
                          'Danna "Ajiye Offline" a jikin kowane karatu (ko ka kunna Auto-Save Offline a Settings) domin ka sake saurare ko da babu data/intanet.',
                        ]
                      : lang === 'ar'
                        ? [
                            'افتح قسم "العلماء" واختر الشيخ لتصفح الكتب والدروس الصوتية المرتبة بالتسلسل.',
                            'استخدم المشغّل للتحكم في السرعة ومؤقت النوم وتدوين ملاحظات الدرس المرتبطة بالتوقيت.',
                            'اضغط "حفظ بدون إنترنت" أو فعّل الحفظ التلقائي من الإعدادات للاستماع لاحقاً دون اتصال.',
                          ]
                        : [
                            'Open Scholars to explore verified teachers and their ordered Book lecture series.',
                            'Expand the audio player for speed controls (1.0x–2.0x), Sleep Timer, Queue, and timestamped Study Notes.',
                            'Tap "Save Offline" on any lecture—or enable Auto-Save Offline in Settings—to listen without internet connection.',
                          ],
                },
                {
                  Icon: Film,
                  title:
                    lang === 'ha'
                      ? '4. Kallon Bidiyo, Reels & Yadda Ake Ɗorawa (+ Button)'
                      : lang === 'ar'
                        ? '٤. مشاهدة المرئيات والمقاطع القصيرة ورفع مقاطعك (+)'
                        : '4. Watching Videos, Reels & Uploading (+ Button)',
                  steps:
                    lang === 'ha'
                      ? [
                          'Buɗe "Reels" domin kallon gajerun bidiyoyin wa’azi. Za ka iya goge sama zuwa na gaba, yi Like, Comment, Share ko Save.',
                          'Domin ɗora naka Reel ko ƙirƙirar Playlist: danna alamar "+" (Plus) da ke tsakiyar ƙasan waya ko sama a kwamfuta.',
                          'Zaɓi "Ɗora Reel", sannan ka ɗora bidiyo daga wayarka ko ka liƙa link na TikTok, YouTube, Instagram, ko Dropbox.',
                        ]
                      : lang === 'ar'
                        ? [
                            'تصفح قسم "المقاطع" (Reels) لمشاهدة التذكيرات الدعوية القصيرة والإعجاب والتعليق والمشاركة.',
                            'لرفع مقطع خاص بك أو إنشاء قائمة تشغيل، اضغط على زر "+" في أسفل الشاشة أو أعلاها.',
                            'يمكنك رفع فيديو من جهازك أو لصق رابط من TikTok أو YouTube أو Instagram أو Dropbox.',
                          ]
                        : [
                            'Swipe through the Reels feed to watch, like, comment on, share, or save short Da’awah reminders.',
                            'Tap the "+" button (center bottom tab on mobile, top bar on desktop) to upload a Reel, start a Playlist, or open Tasbih/Qur’an quickly.',
                            'Upload a local video file directly or paste a link from TikTok, YouTube, Instagram, or Dropbox.',
                          ],
                },
                {
                  Icon: Sparkles,
                  title:
                    lang === 'ha'
                      ? '5. Tasbihi, Azkar, Hisnul Muslim, Lokutan Sallah, Kalanda & Quiz'
                      : lang === 'ar'
                        ? '٥. التسبيح والأذكار وحصن المسلم ومواقيت الصلاة والتقويم والاختبار'
                        : '5. Tasbih, Adhkar, Du’as, Prayer Times, Calendar & Quiz',
                  steps:
                    lang === 'ha'
                      ? [
                          'Shiga "Tasbihi da Azkar": danna da’irar carbi don ƙidayawa (da zaɓin sautin chime da vibration) ko karanta Azkar na Safiya da Yamma.',
                          'Duba sauran tabs a ciki: "Hisnul Muslim" don addu’o’in kullum, "Sunayen Allah 99" don hadda, da "Tambayoyin Ilimi (Quiz)".',
                          'Buɗe "Lokutan Sallah & Alƙibla" ka danna "Sabunta GPS" ko ka zaɓi Jiha (ciki har da Zamfara, Kano, Sokoto, Abuja...) don sahihin lokaci da nuna Alƙibla.',
                          'A cikin "Kayan Ibada (Tools)" za ka iya bibiyar Salloli 5 na rana, tsarin Khatmar Al-Kur’ani, da lissafin Zakkah.',
                        ]
                      : lang === 'ar'
                        ? [
                            'افتح "التسبيح والأذكار" لاستخدام المسبحة الرقمية وأذكار الصباح والمساء التي تعمل دون إنترنت.',
                            'تصفح التبويبات المدمجة: أدعية حصن المسلم، أسماء الله الحسنى ٩٩، والاختبار الإسلامي.',
                            'من "مواقيت الصلاة والقبلة" يمكنك تفعيل موقعك التلقائي GPS أو اختيار مدينتك لمعرفة الأوقات واتجاه القبلة.',
                            'استخدم أدوات العبادة لمتابعة الصلوات الخمس وخطة ختم القرآن وحاسبة الزكاة والتقويم الهجري.',
                          ]
                        : [
                            'Open Tasbih & Adhkar for the offline digital counter (with optional sound chime) and Morning/Evening supplications.',
                            'Explore built-in tabs: Hisnul Muslim categorized Du’as, 99 Names of Allah, and the interactive Islamic Knowledge Quiz.',
                            'Use Prayer Times & Qibla Compass with automatic GPS detection or state selection, plus the Animated Hijri Calendar.',
                            'Track your 5 Daily Prayers, plan a Ramadan/yearly Khatmah, and compute Zakat inside the Ibadah Tools tab.',
                          ],
                },
                {
                  Icon: Smartphone,
                  title:
                    lang === 'ha'
                      ? '6. Sanarwar Waya, Sauke APK, Gayyatar Abokai & Tsaron PIN'
                      : lang === 'ar'
                        ? '٦. الإشعارات، تحميل APK، دعوة الأصدقاء، وقفل PIN'
                        : '6. Notifications, Direct APK, Inviting Friends & PIN Lock',
                  steps:
                    lang === 'ha'
                      ? [
                          'Kunna Sanarwa: buɗe Menu -> Saituna -> "Kunna Sanarwar Waya" domin sanarwa ta rinka shigowa a saman wayarka duk lokacin da aka ɗora sabon karatu ko bidiyo.',
                          'Gayyata & Direct APK: buɗe Menu -> "Gayyaci Abokai" domin kwafar link na gayyata, QR code, ko danna "Sauke Direct APK" don sanya manhajar Android kai tsaye.',
                          'Tsaron PIN: a cikin Settings, ka sanya lambar sirri (PIN) mai lambobi 4–8 domin kulle asusunka a wannan wayar.',
                        ]
                      : lang === 'ar'
                        ? [
                            'لتفعيل التنبيهات أعلى الشاشة: انتقل إلى الإعدادات واضغط "تفعيل إشعارات الهاتف" لتصلك إشعارات الدروس الجديدة فوراً.',
                            'لدعوة أصدقائك أو تنزيل ملف APK: افتح القائمة -> دعوة الأصدقاء لمسح رمز QR أو نسخ الرابط أو الضغط على "تحميل APK مباشرة".',
                            'لحماية حسابك على الجهاز: فعّل رمز الأمان PIN (٤ إلى ٨ أرقام) من صفحة الإعدادات.',
                          ]
                        : [
                            'Enable Upload Alerts in Menu -> Settings -> Phone Upload Notifications so new lectures trigger top-of-phone banners.',
                            'Open Menu -> Invite Friends to share your referral link, scan the QR code, or tap "Download Direct APK" for Android.',
                            'Set a 4–8 digit Security PIN inside Settings to lock your profile and saved preferences on this device.',
                          ],
                },
              ] as const
            ).map((section, idx) => {
              const Icon = section.Icon;
              const isOpen = openStep === idx;
              return (
                <div
                  key={section.title}
                  className="rounded-xl border border-[#DBEAFE] dark:border-[#333333] bg-[#F8FAFC] dark:bg-[#0B0B0B] overflow-hidden"
                >
                  <button
                    type="button"
                    onClick={() => setOpenStep(isOpen ? null : idx)}
                    aria-expanded={isOpen}
                    className="w-full flex items-center justify-between gap-3 p-4 text-start cursor-pointer hover:bg-[#EFF6FF] dark:hover:bg-[#171717] transition-colors"
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <span className="h-8 w-8 rounded-lg bg-[#EFF6FF] dark:bg-[#FFA500]/15 text-[#2563EB] dark:text-[#FFA500] flex items-center justify-center shrink-0">
                        <Icon className="h-4 w-4" />
                      </span>
                      <span className="text-sm font-bold text-[#0F172A] dark:text-white">
                        {section.title}
                      </span>
                    </span>
                    <ChevronDown
                      className={`h-4 w-4 shrink-0 text-[#475569] dark:text-[#BDBDBD] transition-transform duration-200 ${
                        isOpen ? 'rotate-180 text-[#2563EB] dark:text-[#FFA500]' : ''
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <ol className="px-4 pb-4 pt-1 space-y-2 border-t border-[#DBEAFE] dark:border-[#262626] text-xs sm:text-sm text-[#475569] dark:text-[#BDBDBD] leading-relaxed">
                      {section.steps.map((step, sIdx) => (
                        <li key={sIdx} className="flex items-start gap-2.5 pt-1">
                          <span className="h-5 w-5 rounded-full bg-[#2563EB]/10 dark:bg-[#FFA500]/15 text-[#2563EB] dark:text-[#FFA500] text-[11px] font-bold tabular-nums flex items-center justify-center shrink-0 mt-0.5">
                            {sIdx + 1}
                          </span>
                          <span>{step}</span>
                        </li>
                      ))}
                    </ol>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
