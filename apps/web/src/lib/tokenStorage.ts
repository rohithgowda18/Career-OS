import { Capacitor } from '@capacitor/core';
import { Preferences } from '@capacitor/preferences';
import { SecureStoragePlugin } from 'capacitor-secure-storage-plugin';

const TOKEN_KEY = 'token';

let memoryToken: string | null = null;
let initialized = false;

/**
 * Platform-aware JWT token storage:
 * - On native Capacitor (Android/iOS), persists tokens in Android Keystore /
 *   iOS Keychain encrypted storage via SecureStoragePlugin (never WebView localStorage),
 *   and caches in memory for synchronous Axios interceptor access.
 * - On web, uses standard localStorage.
 */
export const tokenStorage = {
  async init(): Promise<void> {
    if (initialized) return;
    initialized = true;

    if (Capacitor.isNativePlatform()) {
      try {
        const res = await SecureStoragePlugin.get({ key: TOKEN_KEY });
        if (res?.value) {
          memoryToken = res.value;
          await this.cleanupLegacyNativeCopies();
          return;
        }
      } catch {
        // Key not found in SecureStoragePlugin; check legacy stores for migration
      }

      try {
        // One-time migration from @capacitor/preferences -> Keystore SecureStoragePlugin
        const { value: prefToken } = await Preferences.get({ key: TOKEN_KEY });
        if (prefToken) {
          memoryToken = prefToken;
          await SecureStoragePlugin.set({ key: TOKEN_KEY, value: prefToken });
          await this.cleanupLegacyNativeCopies();
          return;
        }

        // One-time migration from WebView localStorage -> Keystore SecureStoragePlugin
        const legacy = localStorage.getItem(TOKEN_KEY);
        if (legacy) {
          memoryToken = legacy;
          await SecureStoragePlugin.set({ key: TOKEN_KEY, value: legacy });
          await this.cleanupLegacyNativeCopies();
        }
      } catch {
        memoryToken = null;
      }
    } else if (typeof window !== 'undefined') {
      try {
        memoryToken = localStorage.getItem(TOKEN_KEY);
      } catch {
        memoryToken = null;
      }
    }
  },

  async cleanupLegacyNativeCopies(): Promise<void> {
    try {
      await Preferences.remove({ key: TOKEN_KEY });
    } catch {
      // ignore
    }
    try {
      localStorage.removeItem(TOKEN_KEY);
    } catch {
      // ignore
    }
  },

  getToken(): string | null {
    if (Capacitor.isNativePlatform()) {
      return memoryToken;
    }
    if (typeof window !== 'undefined') {
      try {
        return localStorage.getItem(TOKEN_KEY);
      } catch {
        return memoryToken;
      }
    }
    return memoryToken;
  },

  async setTokenAsync(token: string | null): Promise<void> {
    memoryToken = token;
    if (Capacitor.isNativePlatform()) {
      if (token) {
        try {
          await SecureStoragePlugin.set({ key: TOKEN_KEY, value: token });
        } catch {
          await Preferences.set({ key: TOKEN_KEY, value: token });
        }
        await this.cleanupLegacyNativeCopies();
      } else {
        try {
          await SecureStoragePlugin.remove({ key: TOKEN_KEY });
        } catch {
          // ignore if key didn't exist
        }
        await this.cleanupLegacyNativeCopies();
      }
      return;
    }

    if (typeof window !== 'undefined') {
      try {
        if (token) {
          localStorage.setItem(TOKEN_KEY, token);
        } else {
          localStorage.removeItem(TOKEN_KEY);
        }
      } catch {
        // ignore storage quota errors
      }
    }
  },

  setToken(token: string | null): void {
    void this.setTokenAsync(token);
  },

  async clearTokenAsync(): Promise<void> {
    await this.setTokenAsync(null);
  },

  clearToken(): void {
    void this.clearTokenAsync();
  },
};
