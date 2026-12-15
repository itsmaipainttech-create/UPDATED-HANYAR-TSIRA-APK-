import { useEffect, useState } from 'react';
import { Check, Copy, HeartHandshake, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { usePlayer } from '../context/PlayerContext';
import { triggerHaptic } from '../lib/native';
import type { AppRoute } from './Layout';

const SUPPORT_BANNER_SRC = `${import.meta.env.BASE_URL}assets/aistudio/imresizer-resize-file_000000009a7c8210abcf2aa6a1e9cb44_0bd380a9.png`;

const HAUSA_DONATION_MESSAGE =
  "IDAN KANA DA SHA'AWAR TAIMAKAWA DOMIN CI GABAN MANHAJAR HANYAR TSIRA, KA BADA GUDUMMAWARKA. ALLAH YA SAKA DA ALHERI.";

const ACCOUNT_DETAILS = {
  bank: 'OPAY',
  number: '9133584393',
  name: 'USMAN ABUBAKAR MAIFENTI',
} as const;

const INITIAL_DELAY_MS = 2000;
const DISMISS_COOLDOWN_MS = 180_000;
const DISMISS_STORAGE_KEY = 'ht_support_banner_cooldown_until_v1';

const EXCLUDED_ROUTES = new Set<AppRoute>(['reels', 'messages', 'admin']);

interface ScrollingWordSpec {
  text: string;
  anim:
    | 'ht-word-3d-wave'
    | 'ht-word-3d-spin'
    | 'ht-word-3d-bounce'
    | 'ht-word-3d-swing'
    | 'ht-word-3d-gold-burst';
  gold?: boolean;
  delayClass: string;
}

const SCROLLING_3D_WORDS: ScrollingWordSpec[] = [
  { text: 'IDAN', anim: 'ht-word-3d-wave', delayClass: '[animation-delay:0ms]' },
  { text: 'KANA', anim: 'ht-word-3d-spin', delayClass: '[animation-delay:180ms]' },
  { text: 'DA', anim: 'ht-word-3d-swing', delayClass: '[animation-delay:360ms]' },
  { text: "SHA'AWAR", anim: 'ht-word-3d-gold-burst', gold: true, delayClass: '[animation-delay:540ms]' },
  { text: 'TAIMAKAWA', anim: 'ht-word-3d-gold-burst', gold: true, delayClass: '[animation-delay:720ms]' },
  { text: 'DOMIN', anim: 'ht-word-3d-bounce', delayClass: '[animation-delay:900ms]' },
  { text: 'CI', anim: 'ht-word-3d-wave', delayClass: '[animation-delay:1080ms]' },
  { text: 'GABAN', anim: 'ht-word-3d-spin', delayClass: '[animation-delay:1260ms]' },
  { text: 'MANHAJAR', anim: 'ht-word-3d-swing', delayClass: '[animation-delay:1440ms]' },
  { text: 'HANYAR', anim: 'ht-word-3d-gold-burst', gold: true, delayClass: '[animation-delay:1620ms]' },
  { text: 'TSIRA,', anim: 'ht-word-3d-gold-burst', gold: true, delayClass: '[animation-delay:1800ms]' },
  { text: 'KA', anim: 'ht-word-3d-bounce', delayClass: '[animation-delay:1980ms]' },
  { text: 'BADA', anim: 'ht-word-3d-wave', delayClass: '[animation-delay:2160ms]' },
  { text: 'GUDUMMAWARKA.', anim: 'ht-word-3d-gold-burst', gold: true, delayClass: '[animation-delay:2340ms]' },
  { text: 'ALLAH', anim: 'ht-word-3d-gold-burst', gold: true, delayClass: '[animation-delay:2520ms]' },
  { text: 'YA', anim: 'ht-word-3d-spin', delayClass: '[animation-delay:2700ms]' },
  { text: 'SAKA', anim: 'ht-word-3d-swing', delayClass: '[animation-delay:2880ms]' },
  { text: 'DA', anim: 'ht-word-3d-bounce', delayClass: '[animation-delay:3060ms]' },
  { text: 'ALHERI.', anim: 'ht-word-3d-gold-burst', gold: true, delayClass: '[animation-delay:3240ms]' },
];

const MOTES = [
  'left-[6%] bottom-[16%] h-1.5 w-1.5 [animation-delay:0ms]',
  'left-[20%] bottom-[26%] h-1 w-1 [animation-delay:650ms]',
  'left-[36%] bottom-[14%] h-1.5 w-1.5 [animation-delay:1300ms]',
  'left-[54%] bottom-[24%] h-1 w-1 [animation-delay:450ms]',
  'left-[70%] bottom-[14%] h-1.5 w-1.5 [animation-delay:1100ms]',
  'left-[85%] bottom-[26%] h-1 w-1 [animation-delay:1850ms]',
];

function IslamicStarEmblem() {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      className="ht-star-3d h-4 w-4 shrink-0 text-[#FACC15] drop-shadow-[0_0_6px_rgba(250,204,21,0.75)]"
      fill="currentColor"
    >
      <path d="M12 1.5l2.6 5.3 5.9.9-4.2 4.1 1 5.9-5.3-2.8-5.3 2.8 1-5.9-4.2-4.1 5.9-.9L12 1.5z" />
    </svg>
  );
}

function getSavedCooldownRemaining(): number {
  try {
    if (typeof window === 'undefined') return 0;
    const raw = sessionStorage.getItem(DISMISS_STORAGE_KEY);
    if (!raw) return 0;
    const until = Number.parseInt(raw, 10);
    if (!Number.isFinite(until)) return 0;
    return Math.max(0, until - Date.now());
  } catch {
    return 0;
  }
}

function saveDismissCooldown(ms: number): void {
  try {
    if (typeof window === 'undefined') return;
    sessionStorage.setItem(DISMISS_STORAGE_KEY, String(Date.now() + ms));
  } catch {
    // ignore storage restriction
  }
}

interface SupportBottomBannerProps {
  route: AppRoute;
  isBlockedByOverlay: boolean;
  onVisibilityChange: (visible: boolean) => void;
}

export function SupportBottomBanner({
  route,
  isBlockedByOverlay,
  onVisibilityChange,
}: SupportBottomBannerProps) {
  const { lang } = useAuth();
  const { currentAudio, isFullPlayerOpen } = usePlayer();

  const [imageState, setImageState] = useState<'loading' | 'loaded' | 'error'>('loading');
  const [adActive, setAdActive] = useState(false);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [cooldownMs, setCooldownMs] = useState<number>(() => {
    const saved = getSavedCooldownRemaining();
    return saved > 0 ? saved : INITIAL_DELAY_MS;
  });

  // Preload exact banner image before reserving any bottom space
  useEffect(() => {
    let active = true;
    const img = new Image();
    img.onload = () => {
      if (active) setImageState('loaded');
    };
    img.onerror = () => {
      if (active) setImageState('error');
    };
    img.src = SUPPORT_BANNER_SRC;
    return () => {
      active = false;
    };
  }, []);

  // Activate bottom ad after splash/dismiss cooldown
  useEffect(() => {
    if (imageState !== 'loaded' || adActive) return;
    const waitMs = Math.max(600, cooldownMs);
    const timer = window.setTimeout(() => {
      setAdActive(true);
    }, waitMs);
    return () => window.clearTimeout(timer);
  }, [imageState, adActive, cooldownMs]);

  const routeAllowed = !EXCLUDED_ROUTES.has(route);
  const shouldRender =
    imageState === 'loaded' &&
    adActive &&
    routeAllowed &&
    !isBlockedByOverlay &&
    !isFullPlayerOpen;

  useEffect(() => {
    onVisibilityChange(shouldRender);
  }, [shouldRender, onVisibilityChange]);

  useEffect(() => {
    return () => {
      onVisibilityChange(false);
    };
  }, [onVisibilityChange]);

  if (!shouldRender) {
    return null;
  }

  const handleDismiss = (e: React.MouseEvent) => {
    e.stopPropagation();
    void triggerHaptic('light');
    setDetailsOpen(false);
    setAdActive(false);
    setCooldownMs(DISMISS_COOLDOWN_MS);
    saveDismissCooldown(DISMISS_COOLDOWN_MS);
  };

  const handleCopyAccount = async () => {
    void triggerHaptic('medium');
    try {
      await navigator.clipboard.writeText(ACCOUNT_DETAILS.number);
    } catch {
      try {
        const ta = document.createElement('textarea');
        ta.value = ACCOUNT_DETAILS.number;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
      } catch {
        // ignore fallback failure
      }
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2400);
  };

  const hasMiniPlayer = Boolean(currentAudio) && !isFullPlayerOpen;

  const titleText =
    lang === 'ha'
      ? 'Tallafin Ci Gaban Hanyar Tsira'
      : lang === 'ar'
        ? 'دعم تطوير تطبيق طريق النجاة'
        : 'Support Hanyar Tsira';

  const bankLabel = lang === 'ha' ? 'Banki' : lang === 'ar' ? 'البنك' : 'Bank';
  const accountLabel =
    lang === 'ha' ? 'Lambar Asusu' : lang === 'ar' ? 'رقم الحساب' : 'Account Number';
  const nameLabel =
    lang === 'ha' ? 'Sunan Asusu' : lang === 'ar' ? 'اسم الحساب' : 'Account Name';
  const copyLabel = copied
    ? lang === 'ha'
      ? 'An kwafi!'
      : lang === 'ar'
        ? 'تم النسخ!'
        : 'Copied!'
    : lang === 'ha'
      ? 'Kwafi Lamba'
      : lang === 'ar'
        ? 'نسخ الرقم'
        : 'Copy';

  const renderMarqueeSegment = (isDuplicate: boolean) => (
    <div
      aria-hidden={isDuplicate ? true : undefined}
      className="ht-perspective-stage flex items-center gap-4 sm:gap-6 pr-6 sm:pr-8 shrink-0"
    >
      {/* 3D Animated Exact Donation Banner Image */}
      <div className="ht-perspective-stage shrink-0 py-0.5">
        <div className="ht-banner-3d relative overflow-hidden rounded-lg border border-[#FACC15]/55 shadow-[0_6px_16px_rgba(0,0,0,0.5)]">
          <img
            src={SUPPORT_BANNER_SRC}
            alt={
              isDuplicate
                ? ''
                : 'Hanyar Tsira - Ka Taimaka Mana Don Cigaban App din - OPAY 9133584393 USMAN ABUBAKAR MAIFENTI'
            }
            onError={() => setImageState('error')}
            className="block h-[44px] sm:h-[52px] w-auto aspect-[5000/1020] object-contain"
            draggable={false}
          />
          <div
            aria-hidden="true"
            className="ht-gold-sheen pointer-events-none absolute inset-y-0 w-1/3 bg-gradient-to-r from-transparent via-[#FEF08A]/55 to-transparent"
          />
        </div>
      </div>

      <IslamicStarEmblem />

      {/* 3D Kinetic Words Scrolling Continuously Right-to-Left */}
      <div className="ht-perspective-stage flex items-center gap-2 sm:gap-2.5 whitespace-nowrap">
        {SCROLLING_3D_WORDS.map((w, idx) => (
          <span
            key={`${isDuplicate ? 'dup' : 'main'}-${idx}`}
            className={`ht-word-scroll-3d ${w.anim} ${w.delayClass} font-display text-xs sm:text-sm font-black tracking-wide ${
              w.gold ? 'ht-word-gold-3d' : 'ht-word-white-3d'
            }`}
          >
            {w.text}
          </span>
        ))}
      </div>

      <IslamicStarEmblem />
    </div>
  );

  return (
    <aside
      aria-label={titleText}
      className={`ht-fade-in fixed left-2 right-2 sm:left-4 sm:right-4 z-30 pointer-events-none ${
        hasMiniPlayer
          ? 'bottom-[calc(8.65rem+env(safe-area-inset-bottom))] lg:bottom-3 lg:left-6 lg:right-[470px]'
          : 'bottom-[calc(3.85rem+env(safe-area-inset-bottom))] lg:bottom-3 lg:left-6 lg:right-6'
      }`}
    >
      <div
        className={`mx-auto w-full pointer-events-auto space-y-1.5 ${
          hasMiniPlayer ? 'lg:max-w-2xl lg:mx-0' : 'lg:max-w-5xl'
        }`}
      >
        {detailsOpen && (
          <div className="ht-sheet-up max-w-[460px] rounded-2xl border border-[#16A34A]/50 dark:border-[#FACC15]/50 bg-[#FFFFFF] dark:bg-[#171717] p-3.5 shadow-xl space-y-2.5">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span className="h-7 w-7 rounded-lg bg-[#16A34A]/15 dark:bg-[#FACC15]/15 flex items-center justify-center shrink-0">
                  <HeartHandshake className="h-4 w-4 text-[#16A34A] dark:text-[#FACC15]" />
                </span>
                <p className="text-xs sm:text-sm font-bold text-[#0F172A] dark:text-[#FFFFFF] truncate">
                  {titleText}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDetailsOpen(false)}
                aria-label="Close support details"
                className="min-h-[30px] min-w-[30px] flex items-center justify-center rounded-lg text-[#475569] dark:text-[#BDBDBD] hover:text-[#0F172A] dark:hover:text-[#FFFFFF] shrink-0 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <p className="text-[11px] sm:text-xs font-medium text-[#334155] dark:text-[#E5E5E5] leading-relaxed">
              {HAUSA_DONATION_MESSAGE}
            </p>

            <div className="rounded-xl border border-[#DBEAFE] dark:border-[#2A2A2A] bg-[#F8FAFC] dark:bg-[#0B0B0B] p-2.5 space-y-1.5">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="text-[#475569] dark:text-[#BDBDBD]">{bankLabel}:</span>
                <span className="font-bold text-[#0F172A] dark:text-[#FFFFFF]">
                  {ACCOUNT_DETAILS.bank}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="text-[#475569] dark:text-[#BDBDBD]">{accountLabel}:</span>
                <div className="flex items-center gap-2">
                  <span className="font-mono font-extrabold text-sm tracking-wide text-[#0F172A] dark:text-[#FACC15]">
                    {ACCOUNT_DETAILS.number}
                  </span>
                  <button
                    type="button"
                    onClick={() => void handleCopyAccount()}
                    className="inline-flex items-center gap-1 rounded-lg bg-[#16A34A] hover:bg-[#15803D] dark:bg-[#FACC15] dark:hover:bg-[#EAB308] px-2.5 py-1 text-[11px] font-bold text-[#FFFFFF] dark:text-[#0B0B0B] cursor-pointer"
                  >
                    {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                    <span>{copyLabel}</span>
                  </button>
                </div>
              </div>
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="text-[#475569] dark:text-[#BDBDBD] shrink-0">{nameLabel}:</span>
                <span className="font-bold text-[#0F172A] dark:text-[#FFFFFF] text-end truncate">
                  {ACCOUNT_DETAILS.name}
                </span>
              </div>
            </div>

            <p className="text-center text-[11px] font-semibold text-[#15803D] dark:text-[#FACC15]">
              Allah Ya Sa Wannan Taimako Alheri A Gare Ka
            </p>
          </div>
        )}

        {/* Single-Row Continuous Scrolling 3D Marquee Banner */}
        <div className="ht-banner-3d-wrap relative overflow-hidden rounded-xl border border-[#FACC15]/50 bg-gradient-to-r from-[#022C22] via-[#064E3B] to-[#022C22] shadow-[0_10px_28px_rgba(2,44,34,0.45)]">
          {/* Dynamic Islamic Emerald-Gold Light Beam */}
          <div
            aria-hidden="true"
            className="ht-stage-beam pointer-events-none absolute inset-y-0 left-0 right-0 bg-[radial-gradient(ellipse_at_center,rgba(250,204,21,0.2),transparent_65%)]"
          />

          {/* Floating GPU Gold Particles */}
          {MOTES.map((moteCls, idx) => (
            <span
              key={idx}
              aria-hidden="true"
              className={`ht-mote pointer-events-none absolute rounded-full bg-[#FDE047]/85 shadow-[0_0_6px_rgba(250,204,21,0.85)] ${moteCls}`}
            />
          ))}

          <button
            type="button"
            onClick={() => {
              void triggerHaptic('light');
              setDetailsOpen((prev) => !prev);
            }}
            aria-expanded={detailsOpen}
            aria-label={titleText}
            className="relative z-[1] block w-full text-start focus:outline-none cursor-pointer"
          >
            <div dir="ltr" className="ht-perspective-stage relative overflow-hidden py-1.5 pr-8">
              <div className="ht-marquee-3d-track">
                {renderMarqueeSegment(false)}
                {renderMarqueeSegment(true)}
              </div>

              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-y-0 left-0 w-4 sm:w-6 bg-gradient-to-r from-[#022C22] to-transparent"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-y-0 right-0 w-8 sm:w-10 bg-gradient-to-l from-[#022C22] to-transparent"
              />
            </div>
          </button>

          <button
            type="button"
            onClick={handleDismiss}
            aria-label="Hide support banner"
            title="Hide banner"
            className="absolute top-1/2 -translate-y-1/2 right-1.5 z-10 h-6 w-6 rounded-full bg-black/55 hover:bg-black/80 border border-[#FACC15]/40 text-[#FEF08A] flex items-center justify-center transition-colors cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </aside>
  );
}
