import { Capacitor } from '@capacitor/core';
import { App as CapApp } from '@capacitor/app';
import { Network } from '@capacitor/network';
import { StatusBar, Style } from '@capacitor/status-bar';
import { SplashScreen } from '@capacitor/splash-screen';
import { Browser } from '@capacitor/browser';

export const isNativeAndroid = (): boolean =>
  Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';

export const isNativeApp = (): boolean => Capacitor.isNativePlatform();

let lifecycleInitialized = false;

export async function initCapacitorApp(options?: {
  onResume?: () => void;
  onBackButton?: () => boolean;
}): Promise<() => void> {
  if (!Capacitor.isNativePlatform() || lifecycleInitialized) {
    return () => {};
  }
  lifecycleInitialized = true;

  try {
    await StatusBar.setStyle({ style: Style.Dark });
    if (isNativeAndroid()) {
      await StatusBar.setBackgroundColor({ color: '#08090A' });
    }
  } catch {
    // StatusBar may not be available on all webviews/devices
  }

  try {
    await SplashScreen.hide();
  } catch {
    // Ignore if already hidden
  }

  const backHandle = await CapApp.addListener('backButton', ({ canGoBack }) => {
    if (options?.onBackButton && options.onBackButton()) {
      return;
    }

    const path = window.location.pathname;
    const isRootScreen = path === '/dashboard' || path === '/login' || path === '/';

    if (!isRootScreen && (canGoBack || window.history.length > 1)) {
      window.history.back();
    } else {
      void CapApp.exitApp();
    }
  });

  const stateHandle = await CapApp.addListener('appStateChange', ({ isActive }) => {
    if (isActive && options?.onResume) {
      options.onResume();
    }
  });

  const urlHandle = await CapApp.addListener('appUrlOpen', ({ url }) => {
    try {
      const parsed = new URL(url);
      if (parsed.protocol === 'careeros:' && parsed.hostname === 'oauth-success') {
        const token = parsed.searchParams.get('token');
        void Browser.close().catch(() => {});
        if (token) {
          window.dispatchEvent(new CustomEvent('careeros-oauth-success', { detail: { token } }));
        }
      }
    } catch {
      // Ignore malformed deep link URLs
    }
  });

  return () => {
    void backHandle.remove();
    void stateHandle.remove();
    void urlHandle.remove();
    lifecycleInitialized = false;
  };
}

export async function getNetworkConnected(): Promise<boolean> {
  if (!Capacitor.isNativePlatform()) {
    return typeof navigator !== 'undefined' ? navigator.onLine : true;
  }
  try {
    const status = await Network.getStatus();
    return status.connected;
  } catch {
    return typeof navigator !== 'undefined' ? navigator.onLine : true;
  }
}

export function subscribeNetworkChange(callback: (connected: boolean) => void): () => void {
  if (!Capacitor.isNativePlatform()) {
    const handleOnline = () => callback(true);
    const handleOffline = () => callback(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }

  let removed = false;
  const listenerPromise = Network.addListener('networkStatusChange', (status) => {
    if (!removed) callback(status.connected);
  });

  return () => {
    removed = true;
    void listenerPromise.then((handle) => handle.remove());
  };
}

export async function openExternalUrl(url: string): Promise<void> {
  if (Capacitor.isNativePlatform()) {
    await Browser.open({ url });
    return;
  }
  window.open(url, '_blank', 'noopener,noreferrer');
}
