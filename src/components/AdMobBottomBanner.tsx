import { useEffect, useRef } from 'react';
import { usePlayer } from '../context/PlayerContext';
import {
  ADMOB_BOTTOM_MARGIN_DP,
  hideBottomAdMobBanner,
  registerAdMobBannerListeners,
  removeBottomAdMobBanner,
  setAdMobHeightCssVar,
  showBottomAdMobBanner,
} from '../lib/admob';
import { isNativeMobileApp } from '../lib/native';
import type { AppRoute } from './Layout';

const EXCLUDED_ROUTES = new Set<AppRoute>(['reels', 'messages', 'admin']);

interface AdMobBottomBannerProps {
  route: AppRoute;
  isBlockedByOverlay: boolean;
  onActiveHeightChange: (heightDp: number) => void;
}

/**
 * Headless native controller that displays the Google AdMob adaptive bottom banner
 * above the mobile navigation bar on Android/iOS without overlapping overlays,
 * full-screen players, or excluded routes. Renders nothing on Web/PWA.
 */
export function AdMobBottomBanner({
  route,
  isBlockedByOverlay,
  onActiveHeightChange,
}: AdMobBottomBannerProps) {
  const { isFullPlayerOpen } = usePlayer();
  const shouldShow = !EXCLUDED_ROUTES.has(route) && !isBlockedByOverlay && !isFullPlayerOpen;
  const shouldShowRef = useRef(shouldShow);
  shouldShowRef.current = shouldShow;
  const lastHeightRef = useRef(0);

  useEffect(() => {
    if (!isNativeMobileApp()) return;

    let active = true;
    let cleanupListeners: (() => void) | null = null;
    let retryTimer: number | null = null;

    const scheduleRetry = () => {
      if (!active || retryTimer !== null) return;
      retryTimer = window.setTimeout(() => {
        retryTimer = null;
        if (active && shouldShowRef.current) {
          void showBottomAdMobBanner(ADMOB_BOTTOM_MARGIN_DP);
        }
      }, 45_000);
    };

    const reportHeight = (height: number) => {
      if (!active) return;
      const safe = shouldShowRef.current && height > 0 ? Math.round(height) : 0;
      lastHeightRef.current = height > 0 ? Math.round(height) : 0;
      setAdMobHeightCssVar(safe);
      onActiveHeightChange(safe);
    };

    void registerAdMobBannerListeners({
      onSizeChanged: (heightDp) => {
        reportHeight(heightDp);
      },
      onLoaded: () => {
        if (retryTimer !== null) {
          window.clearTimeout(retryTimer);
          retryTimer = null;
        }
        if (lastHeightRef.current > 0 && shouldShowRef.current) {
          reportHeight(lastHeightRef.current);
        }
      },
      onFailedToLoad: () => {
        lastHeightRef.current = 0;
        setAdMobHeightCssVar(0);
        if (active) onActiveHeightChange(0);
        scheduleRetry();
      },
    }).then((cleanup) => {
      if (!active) {
        cleanup();
      } else {
        cleanupListeners = cleanup;
      }
    });

    const handleOnline = () => {
      if (shouldShowRef.current) {
        void showBottomAdMobBanner(ADMOB_BOTTOM_MARGIN_DP);
      }
    };
    window.addEventListener('online', handleOnline);

    return () => {
      active = false;
      if (retryTimer !== null) window.clearTimeout(retryTimer);
      window.removeEventListener('online', handleOnline);
      cleanupListeners?.();
      setAdMobHeightCssVar(0);
      onActiveHeightChange(0);
      void removeBottomAdMobBanner();
    };
  }, [onActiveHeightChange]);

  useEffect(() => {
    if (!isNativeMobileApp()) return;

    if (shouldShow) {
      void showBottomAdMobBanner(ADMOB_BOTTOM_MARGIN_DP).then((ok) => {
        if (ok && shouldShowRef.current && lastHeightRef.current > 0) {
          setAdMobHeightCssVar(lastHeightRef.current);
          onActiveHeightChange(lastHeightRef.current);
        }
      });
    } else {
      void hideBottomAdMobBanner();
      onActiveHeightChange(0);
    }
  }, [shouldShow, onActiveHeightChange]);

  return null;
}
