import { useEffect, useRef, type ReactNode } from 'react';

interface AutoGlidingStripProps {
  children: ReactNode;
  className?: string;
  speedPxPerSec?: number;
}

/**
 * Gently glides overflowing horizontal button strips back and forth so
 * off-screen buttons remain discoverable on narrow screens, while pausing
 * immediately on pointer, touch, scroll, or keyboard focus interaction.
 */
export function AutoGlidingStrip({
  children,
  className = '',
  speedPxPerSec = 24,
}: AutoGlidingStripProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const pausedUntilRef = useRef<number>(0);
  const pointerInsideRef = useRef<boolean>(false);
  const directionRef = useRef<1 | -1>(1);
  const posRef = useRef<number>(0);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof window === 'undefined') return;

    const prefersReduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    let rafId = 0;
    let lastTs = 0;

    posRef.current = el.scrollLeft;

    const pauseBriefly = (ms = 3600) => {
      pausedUntilRef.current = performance.now() + ms;
      if (containerRef.current) {
        posRef.current = containerRef.current.scrollLeft;
      }
    };

    const onPointerDown = () => {
      pauseBriefly(5000);
    };
    const onWheel = () => {
      pauseBriefly(4000);
    };
    const onTouchStart = () => {
      pauseBriefly(5000);
    };
    const onFocusIn = () => {
      pauseBriefly(4500);
    };
    const onMouseEnter = () => {
      pointerInsideRef.current = true;
      posRef.current = el.scrollLeft;
    };
    const onMouseLeave = () => {
      pointerInsideRef.current = false;
      posRef.current = el.scrollLeft;
      pausedUntilRef.current = performance.now() + 900;
    };

    el.addEventListener('pointerdown', onPointerDown, { passive: true });
    el.addEventListener('touchstart', onTouchStart, { passive: true });
    el.addEventListener('wheel', onWheel, { passive: true });
    el.addEventListener('focusin', onFocusIn);
    el.addEventListener('mouseenter', onMouseEnter);
    el.addEventListener('mouseleave', onMouseLeave);

    const step = (ts: number) => {
      if (!lastTs) lastTs = ts;
      const dt = Math.min(0.05, Math.max(0, (ts - lastTs) / 1000));
      lastTs = ts;

      const node = containerRef.current;
      if (node) {
        const maxScroll = node.scrollWidth - node.clientWidth;
        if (
          maxScroll > 6 &&
          !pointerInsideRef.current &&
          ts >= pausedUntilRef.current &&
          document.visibilityState === 'visible'
        ) {
          // Sync if external code or scrollbar moved scrollLeft significantly
          if (Math.abs(node.scrollLeft - posRef.current) > 4) {
            posRef.current = node.scrollLeft;
          }

          posRef.current += directionRef.current * speedPxPerSec * dt;

          if (posRef.current >= maxScroll) {
            posRef.current = maxScroll;
            directionRef.current = -1;
            pausedUntilRef.current = ts + 1100;
          } else if (posRef.current <= 0) {
            posRef.current = 0;
            directionRef.current = 1;
            pausedUntilRef.current = ts + 1100;
          }

          node.scrollLeft = posRef.current;
        }
      }

      rafId = window.requestAnimationFrame(step);
    };

    // Slight initial pause before gliding so user sees initial state clearly
    pausedUntilRef.current = performance.now() + 850;
    rafId = window.requestAnimationFrame(step);

    return () => {
      window.cancelAnimationFrame(rafId);
      el.removeEventListener('pointerdown', onPointerDown);
      el.removeEventListener('touchstart', onTouchStart);
      el.removeEventListener('wheel', onWheel);
      el.removeEventListener('focusin', onFocusIn);
      el.removeEventListener('mouseenter', onMouseEnter);
      el.removeEventListener('mouseleave', onMouseLeave);
    };
  }, [speedPxPerSec]);

  return (
    <div
      ref={containerRef}
      dir="ltr"
      className={`flex items-center gap-2 overflow-x-auto no-scrollbar pb-1 px-0.5 ${className}`}
    >
      {children}
    </div>
  );
}
