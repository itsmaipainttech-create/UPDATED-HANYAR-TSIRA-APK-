import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App.tsx';
import './index.css';

if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  const hadController = Boolean(navigator.serviceWorker.controller);
  let reloadedForSw = false;

  const updateSW = registerSW({
    immediate: true,
    onRegisteredSW(_swUrl, registration) {
      if (!registration) return;

      const triggerCheck = () => {
        void registration.update().catch(() => {
          // ignore transient offline update checks
        });
      };

      window.setInterval(triggerCheck, 60 * 1000);

      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') {
          triggerCheck();
        }
      });

      window.addEventListener('online', triggerCheck);
    },
    onNeedRefresh() {
      window.dispatchEvent(new CustomEvent('ht-sw-need-refresh'));
      void updateSW(true);
    },
  });

  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadController || reloadedForSw) return;
    const lastReload = Number(sessionStorage.getItem('ht_sw_reload_ts') || '0');
    if (Date.now() - lastReload < 10_000) return;
    reloadedForSw = true;
    sessionStorage.setItem('ht_sw_reload_ts', String(Date.now()));
    window.location.reload();
  });
}

createRoot(document.getElementById('root')!).render(<App />);
