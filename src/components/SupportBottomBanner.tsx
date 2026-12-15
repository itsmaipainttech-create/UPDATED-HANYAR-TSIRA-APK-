import { useEffect, useState } from 'react';
import { Check, Copy, HeartHandshake, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { usePlayer } from '../context/PlayerContext';
import { triggerHaptic } from '../lib/native';
import type { AppRoute } from './Layout';

const SUPPORT_BANNER_SRC = `${import.meta.env.BASE_URL}assets/aistudio/imresizer-resize-file_000000009a7c8210abcf2aa6a1e9cb44_0bd380a9.png`;

const ACCOUNT_DETAILS = {
  bank: 'OPAY',
  number: '9133584393',
  name: 'USMAN ABUBAKAR MAIFENTI',
} as const;

// Non-intrusive timed cycle for the bottom voluntary support banner
const INITIAL_DELAY_MS = 3500;
const DISPLAY_DURATION_MS = 45_000;
const AUTO_COOLDOWN_MS = 35_000;
const DISMISS_COOLDOWN_MS = 180_000;
const DISMISS_STORAGE_KEY = 'ht_support_banner_cooldown_until_v1';

const EXCLUDED_ROUTES = new Set<AppRoute>(['reels', 'messages', 'admin']);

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
  const [cycleVisible, setCycleVisible] = useState(false);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [cooldownMs, setCooldownMs] = useState<number>(() => {
    const saved = getSavedCooldownRemaining();
    return saved > 0 ? saved : INITIAL_DELAY_MS;
  });

  // Preload exact banner image before reserving any screen space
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

  // Timed visibility & cooldown interval (paused while details card is expanded)
  useEffect(() => {
    if (imageState !== 'loaded') return;

    if (!cycleVisible) {
      const waitMs = Math.max(1000, cooldownMs);
      const timer = window.setTimeout(() => {
        setCycleVisible(true);
      }, waitMs);
      return () => window.clearTimeout(timer);
    }

    if (detailsOpen) {
      return;
    }

    const hideTimer = window.setTimeout(() => {
      setCycleVisible(false);
      setCooldownMs(AUTO_COOLDOWN_MS);
    }, DISPLAY_DURATION_MS);

    return () => window.clearTimeout(hideTimer);
  }, [imageState, cycleVisible, cooldownMs, detailsOpen]);

  const routeAllowed = !EXCLUDED_ROUTES.has(route);
  const shouldRender =
    imageState === 'loaded' &&
    cycleVisible &&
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
    setCycleVisible(false);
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

  const hasMobileMiniPlayer = Boolean(currentAudio) && !isFullPlayerOpen;

  const titleText =
    lang === 'ha'
      ? 'Tallafin Ci Gaban Hanyar Tsira'
      : lang === 'ar'
        ? 'دعم تطوير تطبيق طريق النجاة'
        : 'Support Hanyar Tsira';

  const subtitleText =
    lang === 'ha'
      ? "Tallafi ne na son rai domin ci gaba da yaɗa wa'azuzzukan malamai da alheri ga al'umma."
      : lang === 'ar'
        ? 'مساهمة تطوعية لدعم استمرار نشر دروس العلماء والخير للأمة.'
        : 'Voluntary support to help sustain Islamic lectures and community benefits.';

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
      className={`ht-fade-in fixed left-2 right-2 sm:left-4 sm:right-4 z-30 pointer-events-none lg:left-6 lg:right-auto lg:w-[440px] ${
        hasMobileMiniPlayer
          ? 'bottom-[calc(8.65rem+env(safe-area-inset-bottom))] lg:bottom-3'
          : 'bottom-[calc(3.85rem+env(safe-area-inset-bottom))] lg:bottom-3'
      }`}
    >
      <div className="mx-auto w-full max-w-[460px] lg:max-w-none pointer-events-auto space-y-1.5">
        {detailsOpen && (
          <div className="ht-sheet-up rounded-2xl border border-[#16A34A]/40 dark:border-[#FFA500]/50 bg-[#FFFFFF] dark:bg-[#171717] p-3.5 shadow-lg space-y-2.5">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span className="h-7 w-7 rounded-lg bg-[#16A34A]/10 dark:bg-[#FFA500]/15 flex items-center justify-center shrink-0">
                  <HeartHandshake className="h-4 w-4 text-[#16A34A] dark:text-[#FFA500]" />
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

            <p className="text-[11px] sm:text-xs text-[#475569] dark:text-[#BDBDBD] leading-relaxed">
              {subtitleText}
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
                  <span className="font-mono font-extrabold text-sm tracking-wide text-[#0F172A] dark:text-[#FFA500]">
                    {ACCOUNT_DETAILS.number}
                  </span>
                  <button
                    type="button"
                    onClick={() => void handleCopyAccount()}
                    className="inline-flex items-center gap-1 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] dark:bg-[#FFA500] dark:hover:bg-[#F28C00] px-2.5 py-1 text-[11px] font-bold text-[#FFFFFF] dark:text-[#0B0B0B] cursor-pointer"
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

            <p className="text-center text-[11px] font-semibold text-[#15803D] dark:text-[#FFA500]">
              Allah Ya Sa Wannan Taimako Alheri A Gare Ka
            </p>
          </div>
        )}

        <div className="relative overflow-hidden rounded-xl border border-[#16A34A]/35 dark:border-[#FFA500]/40 bg-[#FFFFFF] dark:bg-[#141414] shadow-md">
          <button
            type="button"
            onClick={() => {
              void triggerHaptic('light');
              setDetailsOpen((prev) => !prev);
            }}
            aria-expanded={detailsOpen}
            aria-label={titleText}
            className="block w-full focus:outline-none cursor-pointer"
          >
            <img
              src={SUPPORT_BANNER_SRC}
              alt="Hanyar Tsira - Ka Taimaka Mana Don Cigaban App din - OPAY 9133584393 USMAN ABUBAKAR MAIFENTI"
              onError={() => setImageState('error')}
              className="block w-full h-auto aspect-[5000/1020] object-contain"
              draggable={false}
            />
          </button>

          <button
            type="button"
            onClick={handleDismiss}
            aria-label="Close banner"
            title="Hide banner"
            className="absolute top-1 right-1 h-5 w-5 rounded-full bg-black/65 hover:bg-black/85 text-white flex items-center justify-center transition-colors cursor-pointer"
          >
            <X className="h-3 w-3" />
          </button>
        </div>
      </div>
    </aside>
  );
}
