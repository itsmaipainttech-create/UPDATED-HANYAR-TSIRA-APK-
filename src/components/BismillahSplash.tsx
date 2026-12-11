import { useCallback, useEffect, useRef, useState } from 'react';
import { Sparkles } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export const SPLASH_SKIP_STORAGE_KEY = 'ht_skip_splash_v1';

export function getSplashSkippedPreference(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return localStorage.getItem(SPLASH_SKIP_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

export function setSplashSkippedPreference(skip: boolean) {
  try {
    if (skip) localStorage.setItem(SPLASH_SKIP_STORAGE_KEY, '1');
    else localStorage.removeItem(SPLASH_SKIP_STORAGE_KEY);
  } catch {
    // ignore storage errors
  }
}

export function BismillahSplash() {
  const { lang } = useAuth();
  const [visible, setVisible] = useState<boolean>(() => !getSplashSkippedPreference());
  const [closing, setClosing] = useState(false);
  const [replaySeed, setReplaySeed] = useState(0);
  const timerRef = useRef<number | null>(null);
  const closeTimerRef = useRef<number | null>(null);

  const dismiss = useCallback(() => {
    if (timerRef.current) window.clearTimeout(timerRef.current);
    if (closeTimerRef.current) window.clearTimeout(closeTimerRef.current);
    setClosing(true);
    closeTimerRef.current = window.setTimeout(() => {
      setVisible(false);
      setClosing(false);
    }, 380);
  }, []);

  const startAutoCloseTimer = useCallback(() => {
    if (timerRef.current) window.clearTimeout(timerRef.current);
    if (closeTimerRef.current) window.clearTimeout(closeTimerRef.current);
    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    timerRef.current = window.setTimeout(() => {
      dismiss();
    }, reduced ? 1200 : 2550);
  }, [dismiss]);

  useEffect(() => {
    if (!visible) return;
    startAutoCloseTimer();
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
      if (closeTimerRef.current) window.clearTimeout(closeTimerRef.current);
    };
  }, [visible, replaySeed, startAutoCloseTimer]);

  useEffect(() => {
    const onReplay = () => {
      setClosing(false);
      setReplaySeed((s) => s + 1);
      setVisible(true);
    };
    window.addEventListener('ht-replay-splash', onReplay);
    return () => window.removeEventListener('ht-replay-splash', onReplay);
  }, []);

  if (!visible) return null;

  const tagline =
    lang === 'ha'
      ? 'Shiriya zuwa Rayuwa Mafi Alkhairi'
      : lang === 'ar'
        ? 'الهداية نحو حياة أفضل'
        : 'Guidance for a Better Life';

  const skipLabel = lang === 'ha' ? 'Wuce' : lang === 'ar' ? 'تخطي' : 'Enter';

  return (
    <div
      key={replaySeed}
      onClick={dismiss}
      role="dialog"
      aria-label="Bismillah introduction"
      className={`fixed inset-0 z-[100] flex flex-col items-center justify-center px-6 select-none overflow-hidden transition-opacity duration-300 bg-[#F8FAFC] dark:bg-[#0B0B0B] text-[#0F172A] dark:text-white ${
        closing ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      {/* Subtle Corner Geometric Frame */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-4 sm:inset-8 rounded-2xl border border-[#DBEAFE] dark:border-[#262626]"
      />

      {/* Skip / Enter button */}
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          dismiss();
        }}
        className="absolute top-[calc(1rem+env(safe-area-inset-top))] end-4 sm:end-8 min-h-[40px] px-3.5 py-1.5 rounded-xl text-xs font-semibold border border-[#DBEAFE] dark:border-[#333333] bg-white/90 dark:bg-[#171717]/90 text-[#475569] dark:text-[#BDBDBD] hover:border-[#2563EB] dark:hover:border-[#FFA500] transition"
      >
        {skipLabel}
      </button>

      {/* Main Calligraphic Centerpiece */}
      <div className="relative z-10 flex flex-col items-center text-center max-w-xl w-full">
        {/* Islamic 8-point Star Medallion & Pen-Nib */}
        <div className="relative mb-6 flex items-center justify-center">
          <svg
            viewBox="0 0 120 120"
            className="w-24 h-24 sm:w-28 sm:h-28 text-[#2563EB] dark:text-[#FFA500] ht-halo-expand"
            aria-hidden="true"
          >
            <rect
              x="22"
              y="22"
              width="76"
              height="76"
              rx="10"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              className="ht-ink-stroke-draw"
            />
            <rect
              x="22"
              y="22"
              width="76"
              height="76"
              rx="10"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              transform="rotate(45 60 60)"
              className="ht-ink-stroke-draw"
            />
            <circle
              cx="60"
              cy="60"
              r="26"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeOpacity="0.45"
            />
          </svg>
          <img
            src="./assets/aistudio/file_000000001f8881f481ee4fc1ec94dfdd_a63df264.png"
            alt="Hanyar Tsira"
            className="absolute w-11 h-11 rounded-full object-cover border border-[#DBEAFE] dark:border-[#FFA500]/50"
          />
        </div>

        {/* Calligraphic Bismillah Reveal with Pen Tracer */}
        <div className="relative w-full py-4 flex items-center justify-center">
          {/* Ghost Stroke Baseline */}
          <p
            dir="rtl"
            lang="ar"
            aria-hidden="true"
            className="ht-font-calligraphy text-[2.25rem] sm:text-[3.35rem] leading-[1.7] tracking-normal text-[#2563EB]/12 dark:text-[#FFA500]/12 select-none"
          >
            بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ
          </p>

          {/* Animated Handwritten Reveal */}
          <p
            dir="rtl"
            lang="ar"
            className="absolute inset-0 flex items-center justify-center ht-font-calligraphy text-[2.25rem] sm:text-[3.35rem] leading-[1.7] text-[#2563EB] dark:text-[#FFA500] ht-calligraphy-reveal"
          >
            بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ
          </p>

          {/* Qalam Pen-Nib Sweeping Right -> Left */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 flex items-center justify-center"
          >
            <div className="ht-pen-nib-sweep flex items-center justify-center">
              <svg
                viewBox="0 0 24 24"
                className="w-7 h-7 text-[#1D4ED8] dark:text-[#FFD166]"
                fill="currentColor"
              >
                <path d="M19.5 3.5L13 10l-2.5 7.5L18 15l6.5-6.5-5-5zm-8.1 10.6l-1.9 1.9c-.4.4-.4 1 0 1.4.4.4 1 .4 1.4 0l1.9-1.9-1.4-1.4z" />
              </svg>
            </div>
          </div>
        </div>

        {/* Ornamental Divider */}
        <div className="w-44 sm:w-64 h-px bg-[#DBEAFE] dark:bg-[#262626] my-3 ht-fade-in" />

        {/* App Brand & Tagline */}
        <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-[#0F172A] dark:text-white ht-stagger-2">
          Hanyar Tsira
        </h1>
        <p className="mt-1.5 text-sm sm:text-base font-medium text-[#475569] dark:text-[#BDBDBD] inline-flex items-center gap-1.5 ht-stagger-3">
          <Sparkles className="w-4 h-4 text-[#2563EB] dark:text-[#FFA500]" />
          <span>{tagline}</span>
        </p>
      </div>
    </div>
  );
}
