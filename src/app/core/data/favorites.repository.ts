import { Injectable, computed, inject } from '@angular/core';
import { QueueItem } from '../domain/models';
import { KvStore } from '../platform/kv-store';
import { ListStore } from './list-store';

export interface Favorite {
  id: string;
  item: QueueItem;
  savedAt: number;
  updatedAt: number;
}

@Injectable({ providedIn: 'root' })
export class FavoritesRepository {
  private readonly store = new ListStore<Favorite>(inject(KvStore), 'favorites.v1');
  readonly favorites = this.store.items;
  readonly ids = computed(() => new Set(this.favorites().map((f) => f.id)));

  load(): Promise<void> {
    return this.store.load();
  }

  isFavorite(id: string): boolean {
    return this.ids().has(id);
  }

  async toggle(item: QueueItem): Promise<boolean> {
    const exists = this.isFavorite(item.id);
    await this.store.update((list) =>
      exists ? list.filter((f) => f.id !== item.id) : [{ id: item.id, item, savedAt: Date.now(), updatedAt: Date.now() }, ...list],
    );
    return !exists;
  }

  async refreshItem(item: QueueItem): Promise<void> {
    if (!this.isFavorite(item.id)) return;
    await this.store.update((list) => list.map((f) => (f.id === item.id ? { ...f, item, updatedAt: Date.now() } : f)));
  }

  async remove(id: string): Promise<void> {
    await this.store.update((list) => list.filter((f) => f.id !== id));
  }

  async clear(): Promise<void> {
    await this.store.set([]);
  }
}
