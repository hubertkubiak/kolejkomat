import { Injectable } from '@angular/core';
import { clear, createStore, del, get, keys, set, UseStore } from 'idb-keyval';

/**
 * The single local store for larger data (favorites, watches, cache, geocoding).
 * IndexedDB works the same in the browser and inside the Capacitor WebView.
 * Small settings live in @capacitor/preferences (see SettingsService).
 */
@Injectable({ providedIn: 'root' })
export class KvStore {
  private readonly store: UseStore | undefined = typeof indexedDB !== 'undefined' ? createStore('kolejkomat', 'kv') : undefined;
  private readonly memory = new Map<string, unknown>();

  async get<T>(key: string): Promise<T | undefined> {
    if (!this.store) return this.memory.get(key) as T | undefined;
    try {
      return await get<T>(key, this.store);
    } catch {
      return this.memory.get(key) as T | undefined;
    }
  }

  async set<T>(key: string, value: T): Promise<void> {
    this.memory.set(key, value);
    if (!this.store) return;
    try {
      await set(key, value, this.store);
    } catch {
      /* quota / private mode: keep in memory */
    }
  }

  async delete(key: string): Promise<void> {
    this.memory.delete(key);
    if (this.store) await del(key, this.store).catch(() => undefined);
  }

  async keys(prefix = ''): Promise<string[]> {
    if (!this.store) return [...this.memory.keys()].filter((k) => k.startsWith(prefix));
    const all = (await keys(this.store).catch(() => [])) as IDBValidKey[];
    return all.map(String).filter((k) => k.startsWith(prefix));
  }

  async deletePrefix(prefix: string): Promise<number> {
    const ks = await this.keys(prefix);
    await Promise.all(ks.map((k) => this.delete(k)));
    return ks.length;
  }

  async clearAll(): Promise<void> {
    this.memory.clear();
    if (this.store) await clear(this.store).catch(() => undefined);
  }
}
