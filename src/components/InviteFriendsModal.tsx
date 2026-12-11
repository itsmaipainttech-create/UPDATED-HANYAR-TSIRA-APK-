import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Check,
  Copy,
  Download,
  QrCode,
  Share2,
  Smartphone,
  Users,
  X,
} from 'lucide-react';
import QRCode from 'qrcode';
import { useAuth } from '../context/AuthContext';
import { getInviteCount, incrementInviteCount } from '../lib/communityTools';
import { nativeShare } from '../lib/native';
import { normalizeMediaUrl } from '../lib/offlineAudio';
import { isSafeHttpUrl, supabase } from '../lib/supabase';
import type { PlatformIdentitySettings } from '../types/database';

const APK_LOCAL_STORAGE_KEY = 'ht_custom_apk_url_v1';

export function InviteFriendsModal({ onClose }: { onClose: () => void }) {
  const { user, profile, isAdmin, lang, theme } = useAuth();
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [qrMode, setQrMode] = useState<'web' | 'apk'>('web');
  const [copied, setCopied] = useState(false);
  const [copiedApk, setCopiedApk] = useState(false);
  const [invitesSent, setInvitesSent] = useState(() => getInviteCount());

  const envApkUrl = (import.meta.env.VITE_ANDROID_APK_URL as string | undefined)?.trim() || '';
  const defaultLocalApk = `${import.meta.env.BASE_URL}hanyar-tsira.apk`;

  const [apkUrl, setApkUrl] = useState<string>(() => {
    try {
      const saved = localStorage.getItem(APK_LOCAL_STORAGE_KEY);
      if (saved && isSafeHttpUrl(saved)) return saved;
    } catch {
      // ignore
    }
    return envApkUrl;
  });

  const [editingApk, setEditingApk] = useState(false);
  const [apkDraft, setApkDraft] = useState('');
  const [savingApk, setSavingApk] = useState(false);

  const refCode =
    profile?.username?.trim() ||
    user?.id?.slice(0, 8) ||
    'friend';

  const baseUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}${window.location.pathname}`
      : 'https://hanyar-tsira.app/';
  const inviteUrl = `${baseUrl}?ref=${encodeURIComponent(refCode)}`;

  // Load admin-configured Direct APK URL from Supabase platform_identity
  useEffect(() => {
    let active = true;
    supabase
      .from('application_settings')
      .select('value')
      .eq('key', 'platform_identity')
      .maybeSingle()
      .then(({ data }) => {
        if (!active || !data?.value || typeof data.value !== 'object') return;
        const val = data.value as Partial<PlatformIdentitySettings>;
        const rawUrl = val.android_apk_url?.trim();
        if (rawUrl && isSafeHttpUrl(rawUrl)) {
          const normalized = normalizeMediaUrl(rawUrl);
          setApkUrl(normalized);
          setApkDraft(rawUrl);
          try {
            localStorage.setItem(APK_LOCAL_STORAGE_KEY, normalized);
          } catch {
            // ignore
          }
        }
      });
    return () => {
      active = false;
    };
  }, []);

  const effectiveApkHref =
    apkUrl && isSafeHttpUrl(apkUrl) ? normalizeMediaUrl(apkUrl) : defaultLocalApk;
  const fullApkShareLink =
    apkUrl && isSafeHttpUrl(apkUrl)
      ? normalizeMediaUrl(apkUrl)
      : typeof window !== 'undefined'
        ? new URL(defaultLocalApk, window.location.href).href
        : baseUrl;

  const qrTargetUrl = qrMode === 'apk' ? fullApkShareLink : inviteUrl;

  const shareMessage =
    lang === 'ha'
      ? `Assalamu Alaikum! Ina gayyatarka zuwa manhajar Hanyar Tsira domin karanta Al-Kur'ani (30 Juz), Tafsir, Muhadara, Addu'o'i da Lokutan Sallah kyauta.\n\nShiga Web App:\n${inviteUrl}\n\nSauke Direct Android APK:\n${fullApkShareLink}`
      : lang === 'ar'
        ? `السلام عليكم! أدعوك لتجربة تطبيق طريق النجاة للقرآن الكريم والدروس والأذكار ومواقيت الصلاة:\n${inviteUrl}\n\nرابط تحميل APK:\n${fullApkShareLink}`
        : `Assalamu Alaikum! Join me on Hanyar Tsira for Qur'an (30 Juz/60 Hizb), audio/video lectures, Du'as & Prayer Times:\n\nWeb App:\n${inviteUrl}\n\nDirect Android APK:\n${fullApkShareLink}`;

  useEffect(() => {
    let active = true;
    const isDark =
      theme === 'dark' ||
      (theme === 'system' &&
        typeof document !== 'undefined' &&
        document.documentElement.classList.contains('dark'));

    QRCode.toDataURL(qrTargetUrl, {
      width: 240,
      margin: 2,
      color: {
        dark: isDark ? '#FFA500' : '#1D4ED8',
        light: isDark ? '#171717' : '#FFFFFF',
      },
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setQrDataUrl('');
      });

    return () => {
      active = false;
    };
  }, [qrTargetUrl, theme]);

  const recordInvite = () => {
    setInvitesSent(incrementInviteCount());
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setCopied(true);
      recordInvite();
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore
    }
  };

  const handleCopyApk = async () => {
    try {
      await navigator.clipboard.writeText(fullApkShareLink);
      setCopiedApk(true);
      recordInvite();
      window.setTimeout(() => setCopiedApk(false), 1800);
    } catch {
      // ignore
    }
  };

  const handleSaveApkLink = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = apkDraft.trim();
    if (!cleaned || !isSafeHttpUrl(cleaned)) return;
    setSavingApk(true);
    const normalized = normalizeMediaUrl(cleaned);
    try {
      const { data: existing } = await supabase
        .from('application_settings')
        .select('value')
        .eq('key', 'platform_identity')
        .maybeSingle();
      const prevObj =
        existing?.value && typeof existing.value === 'object'
          ? (existing.value as Record<string, unknown>)
          : {};
      await supabase.from('application_settings').upsert(
        {
          key: 'platform_identity',
          value: { ...prevObj, android_apk_url: normalized },
          is_public: true,
        },
        { onConflict: 'key' }
      );
      localStorage.setItem(APK_LOCAL_STORAGE_KEY, normalized);
      setApkUrl(normalized);
      setEditingApk(false);
    } finally {
      setSavingApk(false);
    }
  };

  const handleNativeShare = async () => {
    const res = await nativeShare({
      title: 'Hanyar Tsira — Guidance for a Better Life',
      text: shareMessage,
      url: inviteUrl,
    });
    if (res !== 'failed') recordInvite();
  };

  const whatsappUrl = `https://wa.me/?text=${encodeURIComponent(shareMessage)}`;
  const telegramUrl = `https://t.me/share/url?url=${encodeURIComponent(inviteUrl)}&text=${encodeURIComponent(shareMessage)}`;

  const heading =
    lang === 'ha'
      ? 'Gayyaci Abokai & Dauko APK'
      : lang === 'ar'
        ? 'دعوة الأصدقاء وتنزيل APK'
        : 'Invite Friends & Direct APK';

  const subtitle =
    lang === 'ha'
      ? 'Raba lada mai gudana (Sadaqah Jariyah) ta hanyar tura link din manhaja ko dauko Direct Android APK.'
      : lang === 'ar'
        ? 'شارك الأجر والصدقة الجارية عبر رابط التطبيق أو رابط تنزيل ملف Android APK المباشر.'
        : 'Share continuous reward (Sadaqah Jariyah) by inviting others via link, QR code, or Direct Android APK download.';

  const modal = (
    <div
      className="fixed inset-0 z-[95] flex items-center justify-center bg-black/75 p-4 ht-fade-in overflow-y-auto"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={heading}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md my-auto rounded-2xl border border-[#DBEAFE] dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#171717] p-5 sm:p-6 shadow-md space-y-4 ht-modal-in max-h-[88dvh] overflow-y-auto"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="h-10 w-10 rounded-xl bg-[#EFF6FF] dark:bg-[#FFA500]/15 text-[#2563EB] dark:text-[#FFA500] flex items-center justify-center shrink-0">
              <Users className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-lg font-bold text-[#0F172A] dark:text-white">
                {heading}
              </h2>
              <p className="text-xs font-semibold text-[#2563EB] dark:text-[#FFA500] tabular-nums">
                {lang === 'ha'
                  ? `Gayyata da aka aika: ${invitesSent}`
                  : lang === 'ar'
                    ? `الدعوات المرسلة: ${invitesSent}`
                    : `Invites shared: ${invitesSent}`}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="min-h-[40px] min-w-[40px] rounded-lg flex items-center justify-center text-[#475569] dark:text-[#BDBDBD] hover:text-[#0F172A] dark:hover:text-white cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <p className="text-xs sm:text-sm text-[#475569] dark:text-[#BDBDBD] leading-relaxed">
          {subtitle}
        </p>

        {/* Direct Android APK App Card */}
        <div className="rounded-2xl border border-[#BFDBFE] dark:border-[#FFA500]/40 bg-[#EFF6FF] dark:bg-[#FFA500]/10 p-4 space-y-3">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="h-9 w-9 rounded-xl bg-[#2563EB] dark:bg-[#FFA500] text-white dark:text-[#0B0B0B] flex items-center justify-center shrink-0">
                <Smartphone className="h-4 w-4" />
              </span>
              <div className="min-w-0">
                <p className="text-xs sm:text-sm font-bold text-[#0F172A] dark:text-white">
                  {lang === 'ha'
                    ? 'Direct Android APK App'
                    : lang === 'ar'
                      ? 'تطبيق أندرويد المباشر (APK)'
                      : 'Direct Android APK App'}
                </p>
                <p className="text-[11px] text-[#475569] dark:text-[#BDBDBD] truncate">
                  {lang === 'ha'
                    ? 'Sauke ko kwafi hanyar dauko APK kai tsaye'
                    : lang === 'ar'
                      ? 'حمّل التطبيق مباشرة أو انسخ رابط APK'
                      : 'Download or copy direct APK link for Android'}
                </p>
              </div>
            </div>
            {isAdmin && (
              <button
                type="button"
                onClick={() => {
                  setApkDraft(apkUrl);
                  setEditingApk((v) => !v);
                }}
                className="text-[11px] font-bold text-[#2563EB] dark:text-[#FFA500] underline shrink-0 cursor-pointer"
              >
                {editingApk ? 'Close' : 'Set APK Link'}
              </button>
            )}
          </div>

          {editingApk && isAdmin && (
            <form onSubmit={handleSaveApkLink} className="flex items-center gap-2">
              <input
                type="url"
                required
                value={apkDraft}
                onChange={(e) => setApkDraft(e.target.value)}
                placeholder="https://www.dropbox.com/.../hanyar-tsira.apk?dl=1"
                className="min-w-0 flex-1 rounded-lg border border-[#BFDBFE] dark:border-[#333333] bg-white dark:bg-[#0B0B0B] px-2.5 py-1.5 text-xs text-[#0F172A] dark:text-white focus:outline-none"
              />
              <button
                type="submit"
                disabled={savingApk}
                className="rounded-lg bg-[#2563EB] dark:bg-[#FFA500] px-3 py-1.5 text-xs font-bold text-white dark:text-[#0B0B0B] cursor-pointer"
              >
                {savingApk ? '...' : 'Save'}
              </button>
            </form>
          )}

          <div className="flex flex-wrap items-center gap-2">
            <a
              href={effectiveApkHref}
              download="hanyar-tsira.apk"
              target="_blank"
              rel="noopener noreferrer"
              onClick={recordInvite}
              className="flex-1 min-h-[42px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] dark:bg-[#FFA500] dark:hover:bg-[#F28C00] px-3.5 py-2 text-xs font-bold text-white dark:text-[#0B0B0B] whitespace-nowrap"
            >
              <Download className="h-4 w-4" />
              <span>
                {lang === 'ha'
                  ? 'Sauke Direct APK'
                  : lang === 'ar'
                    ? 'تحميل APK مباشرة'
                    : 'Download Direct APK'}
              </span>
            </a>
            <button
              type="button"
              onClick={() => void handleCopyApk()}
              className="min-h-[42px] inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#BFDBFE] dark:border-[#333333] bg-white dark:bg-[#171717] px-3.5 py-2 text-xs font-bold text-[#0F172A] dark:text-white hover:border-[#2563EB] dark:hover:border-[#FFA500] cursor-pointer whitespace-nowrap"
            >
              {copiedApk ? <Check className="h-3.5 w-3.5 text-[#16A34A]" /> : <Copy className="h-3.5 w-3.5 text-[#2563EB] dark:text-[#FFA500]" />}
              <span>
                {copiedApk
                  ? lang === 'ha'
                    ? 'An kwafi APK!'
                    : 'APK Copied'
                  : lang === 'ha'
                    ? 'Kwafi Link APK'
                    : 'Copy APK Link'}
              </span>
            </button>
          </div>
        </div>

        {/* Scannable QR Code Card with Web / APK toggle */}
        <div className="flex flex-col items-center justify-center rounded-2xl border border-[#DBEAFE] dark:border-[#333333] bg-[#F8FAFC] dark:bg-[#0B0B0B] p-4 gap-2.5">
          <div className="inline-flex rounded-lg border border-[#DBEAFE] dark:border-[#333333] bg-white dark:bg-[#171717] p-0.5 text-[11px] font-bold">
            <button
              type="button"
              onClick={() => setQrMode('web')}
              className={`rounded-md px-3 py-1 cursor-pointer ${
                qrMode === 'web'
                  ? 'bg-[#2563EB] dark:bg-[#FFA500] text-white dark:text-[#0B0B0B]'
                  : 'text-[#475569] dark:text-[#BDBDBD]'
              }`}
            >
              {lang === 'ha' ? 'QR na App' : 'Web App QR'}
            </button>
            <button
              type="button"
              onClick={() => setQrMode('apk')}
              className={`rounded-md px-3 py-1 cursor-pointer ${
                qrMode === 'apk'
                  ? 'bg-[#2563EB] dark:bg-[#FFA500] text-white dark:text-[#0B0B0B]'
                  : 'text-[#475569] dark:text-[#BDBDBD]'
              }`}
            >
              {lang === 'ha' ? 'QR na APK' : 'APK QR'}
            </button>
          </div>

          {qrDataUrl ? (
            <img
              src={qrDataUrl}
              alt="Hanyar Tsira Invite QR Code"
              className="w-36 h-36 rounded-xl border border-[#DBEAFE] dark:border-[#333333]"
            />
          ) : (
            <div className="w-36 h-36 rounded-xl flex items-center justify-center border border-[#DBEAFE] dark:border-[#333333]">
              <QrCode className="w-10 h-10 text-[#2563EB] dark:text-[#FFA500]" />
            </div>
          )}
          <span className="text-[11px] font-medium text-[#475569] dark:text-[#BDBDBD] flex items-center gap-1.5 text-center">
            <QrCode className="w-3.5 h-3.5 shrink-0 text-[#2563EB] dark:text-[#FFA500]" />
            <span>
              {qrMode === 'apk'
                ? lang === 'ha'
                  ? 'Haskaka don sauke APK a wayar Android'
                  : 'Scan to download the Android APK directly'
                : lang === 'ha'
                  ? 'Haskaka da kamera domin budewa nan take'
                  : lang === 'ar'
                    ? 'امسح الرمز لفتح التطبيق مباشرة'
                    : 'Scan with any phone camera to open instantly'}
            </span>
          </span>
        </div>

        {/* Copy Invite Web Link Box */}
        <div className="flex items-center gap-2 rounded-xl border border-[#BFDBFE] dark:border-[#333333] bg-[#EFF6FF] dark:bg-[#0B0B0B] p-2">
          <input
            type="text"
            readOnly
            value={inviteUrl}
            aria-label="Invite link"
            className="min-w-0 flex-1 bg-transparent px-2 text-xs font-mono text-[#0F172A] dark:text-white focus:outline-none"
          />
          <button
            type="button"
            onClick={() => void handleCopy()}
            className="min-h-[38px] inline-flex items-center gap-1.5 rounded-lg bg-[#2563EB] dark:bg-[#FFA500] px-3 py-1.5 text-xs font-bold text-white dark:text-[#0B0B0B] shrink-0 cursor-pointer whitespace-nowrap"
          >
            {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
            <span>
              {copied
                ? lang === 'ha'
                  ? 'An kwafa'
                  : 'Copied'
                : lang === 'ha'
                  ? 'Kwafi Link'
                  : 'Copy Link'}
            </span>
          </button>
        </div>

        {/* Share Channels */}
        <div className="grid grid-cols-3 gap-2.5">
          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={recordInvite}
            className="min-h-[44px] inline-flex items-center justify-center rounded-xl border border-[#BFDBFE] dark:border-[#333333] bg-[#F8FAFC] dark:bg-[#0B0B0B] text-xs font-bold text-[#0F172A] dark:text-white hover:border-[#2563EB] dark:hover:border-[#FFA500]"
          >
            WhatsApp
          </a>
          <a
            href={telegramUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={recordInvite}
            className="min-h-[44px] inline-flex items-center justify-center rounded-xl border border-[#BFDBFE] dark:border-[#333333] bg-[#F8FAFC] dark:bg-[#0B0B0B] text-xs font-bold text-[#0F172A] dark:text-white hover:border-[#2563EB] dark:hover:border-[#FFA500]"
          >
            Telegram
          </a>
          <button
            type="button"
            onClick={() => void handleNativeShare()}
            className="min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#2563EB] dark:bg-[#FFA500] text-xs font-bold text-white dark:text-[#0B0B0B] cursor-pointer"
          >
            <Share2 className="h-3.5 w-3.5" />
            <span>{lang === 'ha' ? 'Raba' : lang === 'ar' ? 'مشاركة' : 'Share'}</span>
          </button>
        </div>
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(modal, document.body) : modal;
}
