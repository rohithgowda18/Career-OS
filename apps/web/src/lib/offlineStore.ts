import type { AxiosInstance, InternalAxiosRequestConfig } from 'axios';
import type { QueryClient } from '@tanstack/react-query';
import { Capacitor } from '@capacitor/core';
import { Preferences } from '@capacitor/preferences';
import { getNetworkConnected, subscribeNetworkChange } from './capacitor';

const DB_NAME = 'career_os_offline_db';
const DB_VERSION = 1;
const STORE_KV = 'kv_store';
const STORE_OUTBOX = 'sync_outbox';
const CACHE_KEY = 'react_query_cache_v1';
const USER_KEY = 'career_os_cached_user_v1';

export interface QueuedMutation {
  id: string;
  method: string;
  url: string;
  data?: unknown;
  createdAt: number;
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_KV)) {
        db.createObjectStore(STORE_KV);
      }
      if (!db.objectStoreNames.contains(STORE_OUTBOX)) {
        db.createObjectStore(STORE_OUTBOX, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function kvGet<T>(key: string): Promise<T | null> {
  try {
    const db = await openDb();
    return await new Promise<T | null>((resolve, reject) => {
      const tx = db.transaction(STORE_KV, 'readonly');
      const req = tx.objectStore(STORE_KV).get(key);
      req.onsuccess = () => resolve((req.result as T) ?? null);
      req.onerror = () => reject(req.error);
    });
  } catch {
    try {
      const raw = localStorage.getItem(key);
      return raw ? (JSON.parse(raw) as T) : null;
    } catch {
      return null;
    }
  }
}

async function kvSet(key: string, value: unknown): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_KV, 'readwrite');
      tx.objectStore(STORE_KV).put(value, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // Ignore quota errors
    }
  }
}

export const offlineStore = {
  getCachedUserSync(): any | null {
    try {
      const raw = localStorage.getItem(USER_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  },

  setCachedUser(user: any | null): void {
    try {
      if (user) {
        const serialized = JSON.stringify(user);
        localStorage.setItem(USER_KEY, serialized);
        if (Capacitor.isNativePlatform()) {
          void Preferences.set({ key: USER_KEY, value: serialized }).catch(() => {});
        }
      } else {
        localStorage.removeItem(USER_KEY);
        if (Capacitor.isNativePlatform()) {
          void Preferences.remove({ key: USER_KEY }).catch(() => {});
        }
      }
    } catch {
      // Ignore storage errors
    }
  },

  async hydrateQueryCache(queryClient: QueryClient): Promise<void> {
    if (Capacitor.isNativePlatform()) {
      try {
        if (!localStorage.getItem(USER_KEY)) {
          const { value } = await Preferences.get({ key: USER_KEY });
          if (value) localStorage.setItem(USER_KEY, value);
        }
      } catch {
        // ignore
      }
    }
    const entries = await kvGet<Array<{ queryKey: readonly unknown[]; data: unknown; dataUpdatedAt: number }>>(CACHE_KEY);
    if (!Array.isArray(entries)) return;
    for (const entry of entries) {
      if (entry?.queryKey && entry.data !== undefined) {
        queryClient.setQueryData(entry.queryKey, entry.data, {
          updatedAt: entry.dataUpdatedAt || Date.now(),
        });
      }
    }
  },

  async persistQueryCache(queryClient: QueryClient): Promise<void> {
    const queries = queryClient.getQueryCache().getAll();
    const serializable = queries
      .filter((q) => q.state.status === 'success' && q.state.data !== undefined)
      .map((q) => ({
        queryKey: q.queryKey,
        data: q.state.data,
        dataUpdatedAt: q.state.dataUpdatedAt,
      }));
    await kvSet(CACHE_KEY, serializable);
  },

  async enqueueMutation(config: InternalAxiosRequestConfig): Promise<QueuedMutation> {
    let parsedData = config.data;
    if (typeof config.data === 'string') {
      try {
        parsedData = JSON.parse(config.data);
      } catch {
        parsedData = config.data;
      }
    }
    const item: QueuedMutation = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
      method: (config.method || 'POST').toUpperCase(),
      url: config.url || '',
      data: parsedData,
      createdAt: Date.now(),
    };

    try {
      const db = await openDb();
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE_OUTBOX, 'readwrite');
        tx.objectStore(STORE_OUTBOX).put(item);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
    } catch {
      const existing = await this.getOutbox();
      existing.push(item);
      localStorage.setItem(STORE_OUTBOX, JSON.stringify(existing));
    }

    window.dispatchEvent(new CustomEvent('career-os-outbox-changed'));
    return item;
  },

  async getOutbox(): Promise<QueuedMutation[]> {
    try {
      const db = await openDb();
      const items = await new Promise<QueuedMutation[]>((resolve, reject) => {
        const tx = db.transaction(STORE_OUTBOX, 'readonly');
        const req = tx.objectStore(STORE_OUTBOX).getAll();
        req.onsuccess = () => resolve((req.result as QueuedMutation[]) || []);
        req.onerror = () => reject(req.error);
      });
      return items.sort((a, b) => a.createdAt - b.createdAt);
    } catch {
      try {
        const raw = localStorage.getItem(STORE_OUTBOX);
        return raw ? (JSON.parse(raw) as QueuedMutation[]) : [];
      } catch {
        return [];
      }
    }
  },

  async removeFromOutbox(id: string): Promise<void> {
    try {
      const db = await openDb();
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE_OUTBOX, 'readwrite');
        tx.objectStore(STORE_OUTBOX).delete(id);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
    } catch {
      const remaining = (await this.getOutbox()).filter((m) => m.id !== id);
      localStorage.setItem(STORE_OUTBOX, JSON.stringify(remaining));
    }
    window.dispatchEvent(new CustomEvent('career-os-outbox-changed'));
  },

  async flushOutbox(client: AxiosInstance, queryClient: QueryClient): Promise<number> {
    const connected = await getNetworkConnected();
    if (!connected) return 0;
    const queue = await this.getOutbox();
    let synced = 0;

    for (const item of queue) {
      try {
        await client.request({
          method: item.method,
          url: item.url,
          data: item.data,
        });
        await this.removeFromOutbox(item.id);
        synced++;
      } catch (err: any) {
        if (!err?.response || err?.code === 'ERR_NETWORK') {
          break; // Still offline; stop and retry on next online event
        }
        // Drop permanent 4xx errors so a bad item doesn't block the queue forever
        if (err.response.status >= 400 && err.response.status < 500) {
          await this.removeFromOutbox(item.id);
        } else {
          break;
        }
      }
    }

    if (synced > 0) {
      await queryClient.invalidateQueries();
    }
    return synced;
  },

  startAutoSync(client: AxiosInstance, queryClient: QueryClient): () => void {
    let persistTimer: ReturnType<typeof setTimeout> | null = null;

    const unsubscribeCache = queryClient.getQueryCache().subscribe(() => {
      if (persistTimer) clearTimeout(persistTimer);
      persistTimer = setTimeout(() => {
        void this.persistQueryCache(queryClient);
      }, 500);
    });

    const unsubscribeNetwork = subscribeNetworkChange((connected) => {
      if (connected) {
        void this.flushOutbox(client, queryClient);
      }
    });

    void getNetworkConnected().then((connected) => {
      if (connected) {
        void this.flushOutbox(client, queryClient);
      }
    });

    return () => {
      if (persistTimer) clearTimeout(persistTimer);
      unsubscribeCache();
      unsubscribeNetwork();
    };
  },
};
