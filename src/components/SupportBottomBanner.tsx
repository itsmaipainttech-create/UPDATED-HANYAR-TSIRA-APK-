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

const INITIAL_DELAY_MS = 2200;
const SCENE_DURATION_MS = 4000;
const DISMISS_COOLDOWN_MS = 180_000;
const DISMISS_STORAGE_KEY = 'ht_support_banner_cooldown_until_v1';

const EXCLUDED_ROUTES = new Set<AppRoute>(['reels', 'messages', 'admin']);

interface KineticWordSpec {
  text: string;
  anim:
    | 'ht-kinetic-fly-left'
    | 'ht-kinetic-fly-right'
    | 'ht-kinetic-launch-depth'
    | 'ht-kinetic-drop-flip'
    | 'ht-kinetic-rise-spin'
    | 'ht-kinetic-gold-impact';
  gold?: boolean;
  delayClass: string;
}

const KINETIC_SCENES: KineticWordSpec[][] = [
  [
    { text: 'IDAN', anim: 'ht-kinetic-fly-left', delayClass: '[animation-delay:0ms]' },
    { text: 'KANA', anim: 'ht-kinetic-drop-flip', delayClass: '[animation-delay:85ms]' },
    { text: 'DA', anim: 'ht-kinetic-rise-spin', delayClass: '[animation-delay:170ms]' },
    { text: "SHA'AWAR", anim: 'ht-kinetic-gold-impact', gold: true, delayClass: '[animation-delay:255ms]' },
    { text: 'TAIMAKAWA', anim: 'ht-kinetic-gold-impact', gold: true, delayClass: '[animation-delay:350ms]' },
  ],
  [
    { text: 'DOMIN', anim: 'ht-kinetic-fly-right', delayClass: '[animation-delay:0ms]' },
    { text: 'CI', anim: 'ht-kinetic-launch-depth', delayClass: '[animation-delay:80ms]' },
    { text: 'GABAN', anim: 'ht-kinetic-drop-flip', delayClass: '[animation-delay:160ms]' },
    { text: 'MANHAJAR', anim: 'ht-kinetic-rise-spin', delayClass: '[animation-delay:245ms]' },
    { text: 'HANYAR', anim: 'ht-kinetic-gold-impact', gold: true, delayClass: '[animation-delay:330ms]' },
    { text: 'TSIRA,', anim: 'ht-kinetic-gold-impact', gold: true, delayClass: '[animation-delay:420ms]' },
  ],
  [
    { text: 'KA', anim: 'ht-kinetic-fly-left', delayClass: '[animation-delay:0ms]' },
    { text: 'BADA', anim: 'ht-kinetic-drop-flip', delayClass: '[animation-delay:75ms]' },
    { text: 'GUDUMMAWARKA.', anim: 'ht-kinetic-gold-impact', gold: true, delayClass: '[animation-delay:160ms]' },
    { text: 'ALLAH', anim: 'ht-kinetic-launch-depth', gold: true, delayClass: '[animation-delay:260ms]' },
    { text: 'YA', anim: 'ht-kinetic-rise-spin', delayClass: '[animation-delay:340ms]' },
    { text: 'SAKA', anim: 'ht-kinetic-fly-right', delayClass: '[animation-delay:410ms]' },
    { text: 'DA', anim: 'ht-kinetic-drop-flip', delayClass: '[animation-delay:480ms]' },
    { text: 'ALHERI.', anim: 'ht-kinetic-gold-impact', gold: true, delayClass: '[animation-delay:560ms]' },
  ],
];

const MOTES = [
  'left-[8%] bottom-[16%] h-1.5 w-1.5 [animation-delay:0ms]',
  'left-[22%] bottom-[24%] h-1 w-1 [animation-delay:700ms]',
  'left-[38%] bottom-[12%] h-1.5 w-1.5 [animation-delay:1400ms]',
  'left-[56%] bottom-[22%] h-1 w-1 [animation-delay:400ms]',
  'left-[72%] bottom-[14%] h-1.5 w-1.5 [animation-delay:1100ms]',
  'left-[86%] bottom-[26%] h-1 w-1 [animation-delay:1900ms]',
];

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
  const [sceneTick, setSceneTick] = useState(0);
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

  // Continuous seamless 3D kinetic typography scene loop
  useEffect(() => {
    if (!shouldRender) return;
    const interval = window.setInterval(() => {
      setSceneTick((prev) => prev + 1);
    }, SCENE_DURATION_MS);
    return () => window.clearInterval(interval);
  }, [shouldRender]);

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

  const activeSceneWords = KINETIC_SCENES[sceneTick % KINETIC_SCENES.length];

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

        {/* Coordinated 3D Cinematic Kinetic Typography + 3D Animated Banner Stage */}
        <div className="ht-banner-3d-wrap relative overflow-hidden rounded-2xl border border-[#FACC15]/50 bg-gradient-to-br from-[#022C22] via-[#064E3B] to-[#052E16] shadow-[0_10px_28px_rgba(2,44,34,0.45)]">
          {/* Subtle Islamic emerald & gold radial spotlight */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_70%_25%,rgba(250,204,21,0.16),transparent_58%)]"
          />

          {/* Lightweight GPU particle motes */}
          {MOTES.map((moteCls, idx) => (
            <span
              key={idx}
              aria-hidden="true"
              className={`ht-mote pointer-events-none absolute rounded-full bg-[#FDE047]/80 shadow-[0_0_6px_rgba(250,204,21,0.8)] ${moteCls}`}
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
            className="relative z-[1] block w-full text-start focus:outline-none cursor-pointer px-2.5 py-2 pr-8 sm:px-3.5 sm:py-2 sm:pr-9"
          >
            <div className="flex flex-col sm:flex-row sm:items-center gap-1.5 sm:gap-3.5">
              {/* 3D Kinetic Typography Stage (Full width on mobile, right stage on sm+) */}
              <div className="ht-perspective-stage order-1 sm:order-2 relative flex-1 min-w-0 min-h-[38px] sm:min-h-[50px] flex items-center justify-center sm:justify-start overflow-hidden px-1">
                <div
                  key={sceneTick}
                  className="ht-perspective-stage flex flex-wrap items-center justify-center sm:justify-start gap-x-1.5 gap-y-0.5 text-center sm:text-start"
                >
                  {activeSceneWords.map((w, idx) => (
                    <span
                      key={`${sceneTick}-${idx}-${w.text}`}
                      className={`ht-kinetic-word ${w.anim} ${w.delayClass} font-display text-[11px] xs:text-xs sm:text-sm font-black tracking-wide leading-tight ${
                        w.gold ? 'ht-word-gold-3d' : 'ht-word-white-3d'
                      }`}
                    >
                      {w.text}
                    </span>
                  ))}
                </div>
              </div>

              {/* Subtle 3D Animated Exact Donation Banner Image */}
              <div className="ht-perspective-stage order-2 sm:order-1 w-full max-w-[290px] sm:w-[235px] md:w-[265px] mx-auto sm:mx-0 shrink-0">
                <div className="ht-banner-3d relative overflow-hidden rounded-lg border border-[#FACC15]/45 shadow-[0_6px_16px_rgba(0,0,0,0.45)]">
                  <img
                    src={SUPPORT_BANNER_SRC}
                    alt="Hanyar Tsira - Ka Taimaka Mana Don Cigaban App din - OPAY 9133584393 USMAN ABUBAKAR MAIFENTI"
                    onError={() => setImageState('error')}
                    className="block w-full h-auto aspect-[5000/1020] object-contain"
                    draggable={false}
                  />
                  {/* Coordinated golden sheen reflection */}
                  <div
                    aria-hidden="true"
                    className="ht-gold-sheen pointer-events-none absolute inset-y-0 w-1/3 bg-gradient-to-r from-transparent via-[#FEF08A]/45 to-transparent"
                  />
                </div>
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={handleDismiss}
            aria-label="Hide support banner"
            title="Hide banner"
            className="absolute top-1.5 right-1.5 z-10 h-6 w-6 rounded-full bg-black/55 hover:bg-black/80 border border-[#FACC15]/40 text-[#FEF08A] flex items-center justify-center transition-colors cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </aside>
  );
}
