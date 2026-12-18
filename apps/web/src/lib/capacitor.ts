import { Capacitor, registerPlugin, type PluginListenerHandle } from '@capacitor/core';
import { App as CapApp } from '@capacitor/app';
import { Network } from '@capacitor/network';
import { StatusBar, Style } from '@capacitor/status-bar';
import { SplashScreen } from '@capacitor/splash-screen';
import { Browser } from '@capacitor/browser';
import { LocalNotifications } from '@capacitor/local-notifications';

export interface SharedPayload {
  text: string;
  subject?: string;
}

interface ShareReceiverPlugin {
  consumePendingShare(): Promise<SharedPayload>;
  addListener(
    eventName: 'shareReceived',
    listenerFunc: (data: SharedPayload) => void
  ): Promise<PluginListenerHandle>;
}

const ShareReceiver = registerPlugin<ShareReceiverPlugin>('ShareReceiver');

let pendingSharePayload: SharedPayload | null = null;

export const isNativeAndroid = (): boolean =>
  Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';

export const isNativeApp = (): boolean => Capacitor.isNativePlatform();

export function getPendingShare(): SharedPayload | null {
  return pendingSharePayload;
}

export function clearPendingShare(): void {
  pendingSharePayload = null;
}

function dispatchSharePayload(payload: SharedPayload) {
  if (!payload?.text?.trim()) return;
  pendingSharePayload = payload;
  window.dispatchEvent(new CustomEvent('careeros-share-received', { detail: payload }));
}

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

  let shareHandle: PluginListenerHandle | null = null;
  try {
    shareHandle = await ShareReceiver.addListener('shareReceived', (payload) => {
      dispatchSharePayload(payload);
    });
    const initialShare = await ShareReceiver.consumePendingShare();
    if (initialShare?.text?.trim()) {
      dispatchSharePayload(initialShare);
    }
  } catch {
    // ShareReceiver plugin unavailable on non-Android platforms
  }

  return () => {
    void backHandle.remove();
    void stateHandle.remove();
    void urlHandle.remove();
    if (shareHandle) void shareHandle.remove();
    lifecycleInitialized = false;
  };
}

export async function scheduleDeadlineReminders(params: {
  seedId: number;
  title: string;
  targetDate: Date | null | undefined;
}): Promise<number> {
  if (!Capacitor.isNativePlatform() || !params.targetDate || isNaN(params.targetDate.getTime())) {
    return 0;
  }

  try {
    const perm = await LocalNotifications.checkPermissions();
    if (perm.display !== 'granted') {
      const req = await LocalNotifications.requestPermissions();
      if (req.display !== 'granted') return 0;
    }

    const now = Date.now();
    const targetMs = params.targetDate.getTime();
    const notifications: Array<{
      id: number;
      title: string;
      body: string;
      schedule: { at: Date; allowWhileIdle: boolean };
    }> = [];

    const twentyFourHoursBefore = targetMs - 24 * 60 * 60 * 1000;
    if (twentyFourHoursBefore > now + 60 * 1000) {
      notifications.push({
        id: Math.abs(params.seedId * 10 + 1) % 2147483647,
        title: `Deadline Tomorrow: ${params.title}`,
        body: '24 hours remaining. Review your prep checklist in Career OS.',
        schedule: { at: new Date(twentyFourHoursBefore), allowWhileIdle: true },
      });
    }

    const threeHoursBefore = targetMs - 3 * 60 * 60 * 1000;
    if (threeHoursBefore > now + 60 * 1000) {
      notifications.push({
        id: Math.abs(params.seedId * 10 + 2) % 2147483647,
        title: `3 Hours Left: ${params.title}`,
        body: 'Closing soon! Tap to open Career OS and submit/prepare.',
        schedule: { at: new Date(threeHoursBefore), allowWhileIdle: true },
      });
    }

    if (notifications.length > 0) {
      await LocalNotifications.schedule({ notifications });
    }
    return notifications.length;
  } catch {
    return 0;
  }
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
