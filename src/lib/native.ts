import { Capacitor } from '@capacitor/core';
import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics';
import { StatusBar, Style } from '@capacitor/status-bar';

export function isNativeMobileApp(): boolean {
  try {
    return Capacitor.isNativePlatform();
  } catch {
    return false;
  }
}

export function isStandaloneApp(): boolean {
  if (isNativeMobileApp()) return true;
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    (window.navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

export async function triggerHaptic(
  kind: 'light' | 'medium' | 'heavy' | 'success' = 'light'
): Promise<void> {
  try {
    if (isNativeMobileApp()) {
      if (kind === 'success') {
        await Haptics.notification({ type: NotificationType.Success });
      } else {
        const style =
          kind === 'heavy'
            ? ImpactStyle.Heavy
            : kind === 'medium'
              ? ImpactStyle.Medium
              : ImpactStyle.Light;
        await Haptics.impact({ style });
      }
      return;
    }

    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      if (kind === 'success') {
        navigator.vibrate([30, 35, 60]);
      } else if (kind === 'heavy') {
        navigator.vibrate(28);
      } else if (kind === 'medium') {
        navigator.vibrate(18);
      } else {
        navigator.vibrate(10);
      }
    }
  } catch {
    // Ignore haptic failures on unsupported devices
  }
}

export async function syncNativeStatusBar(isDark: boolean): Promise<void> {
  if (typeof document !== 'undefined') {
    const themeMeta = document.querySelector('meta[name="theme-color"]');
    if (themeMeta) {
      themeMeta.setAttribute('content', isDark ? '#0B0B0B' : '#2563EB');
    }
    const appleMeta = document.querySelector('meta[name="apple-mobile-web-app-status-bar-style"]');
    if (appleMeta) {
      appleMeta.setAttribute('content', isDark ? 'black-translucent' : 'default');
    }
  }

  if (!isNativeMobileApp()) return;
  try {
    await StatusBar.setStyle({ style: isDark ? Style.Dark : Style.Light });
    if (Capacitor.getPlatform() === 'android') {
      await StatusBar.setBackgroundColor({ color: isDark ? '#0B0B0B' : '#2563EB' });
    }
  } catch {
    // Ignore status bar errors outside native runtime
  }
}

export async function nativeShare({
  title,
  text,
  url,
}: {
  title: string;
  text?: string;
  url: string;
}): Promise<'shared' | 'copied' | 'failed'> {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      await navigator.share({ title, text, url });
      return 'shared';
    }
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      return 'failed';
    }
  }

  try {
    const payload = text ? `${text}\n${url}` : url;
    await navigator.clipboard.writeText(payload);
    return 'copied';
  } catch {
    return 'failed';
  }
}
