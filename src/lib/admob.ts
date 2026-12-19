import {
  AdMob,
  BannerAdPluginEvents,
  BannerAdPosition,
  BannerAdSize,
  type AdMobBannerSize,
} from '@capacitor-community/admob';
import type { PluginListenerHandle } from '@capacitor/core';
import { isNativeMobileApp } from './native';

export const ADMOB_ANDROID_APP_ID = 'ca-app-pub-5804579551711289~3987584069';
export const ADMOB_BANNER_AD_UNIT_ID =
  (import.meta.env.VITE_ADMOB_BANNER_ID as string | undefined)?.trim() ||
  'ca-app-pub-5804579551711289/2355070010';

// Matches the height of the mobile bottom tab bar (`h-14` = 56dp)
export const ADMOB_BOTTOM_MARGIN_DP = 56;

// Temporarily set to true to verify AdMob rendering with Google Test Ads.
// Set back to false before building the final Play Store release (.aab).
export const ADMOB_TEST_MODE = true;

let initPromise: Promise<boolean> | null = null;
let bannerCreated = false;

export function setAdMobHeightCssVar(heightDp: number): void {
  if (typeof document === 'undefined') return;
  const safe = Number.isFinite(heightDp) && heightDp > 0 ? Math.round(heightDp) : 0;
  document.documentElement.style.setProperty('--ht-admob-height', `${safe}px`);
}

export async function initializeAdMob(): Promise<boolean> {
  if (!isNativeMobileApp()) return false;
  if (initPromise) return initPromise;

  initPromise = (async () => {
    try {
      await AdMob.initialize({
        initializeForTesting: ADMOB_TEST_MODE,
      });
      return true;
    } catch {
      initPromise = null;
      return false;
    }
  })();

  return initPromise;
}

export async function registerAdMobBannerListeners(handlers: {
  onSizeChanged: (heightDp: number) => void;
  onLoaded: () => void;
  onFailedToLoad: () => void;
}): Promise<() => void> {
  if (!isNativeMobileApp()) return () => {};

  const handles: PluginListenerHandle[] = [];
  try {
    handles.push(
      await AdMob.addListener(BannerAdPluginEvents.SizeChanged, (info: AdMobBannerSize) => {
        handlers.onSizeChanged(info?.height || 0);
      })
    );
    handles.push(
      await AdMob.addListener(BannerAdPluginEvents.Loaded, () => {
        handlers.onLoaded();
      })
    );
    handles.push(
      await AdMob.addListener(BannerAdPluginEvents.FailedToLoad, () => {
        bannerCreated = false;
        handlers.onFailedToLoad();
      })
    );
  } catch {
    // Ignore listener setup failures outside native runtime
  }

  return () => {
    for (const h of handles) {
      void h.remove();
    }
  };
}

export async function showBottomAdMobBanner(marginDp = ADMOB_BOTTOM_MARGIN_DP): Promise<boolean> {
  if (!isNativeMobileApp()) return false;
  const ready = await initializeAdMob();
  if (!ready) return false;

  try {
    if (bannerCreated) {
      await AdMob.resumeBanner();
      return true;
    }
    await AdMob.showBanner({
      adId: ADMOB_BANNER_AD_UNIT_ID,
      adSize: BannerAdSize.ADAPTIVE_BANNER,
      position: BannerAdPosition.BOTTOM_CENTER,
      margin: marginDp,
      isTesting: ADMOB_TEST_MODE,
    });
    bannerCreated = true;
    return true;
  } catch {
    bannerCreated = false;
    setAdMobHeightCssVar(0);
    return false;
  }
}

export async function hideBottomAdMobBanner(): Promise<void> {
  if (!isNativeMobileApp() || !bannerCreated) {
    setAdMobHeightCssVar(0);
    return;
  }
  try {
    await AdMob.hideBanner();
  } catch {
    // Ignore hide errors
  } finally {
    setAdMobHeightCssVar(0);
  }
}

export async function removeBottomAdMobBanner(): Promise<void> {
  if (!isNativeMobileApp() || !bannerCreated) {
    setAdMobHeightCssVar(0);
    return;
  }
  try {
    await AdMob.removeBanner();
  } catch {
    // Ignore remove errors
  } finally {
    bannerCreated = false;
    setAdMobHeightCssVar(0);
  }
}
