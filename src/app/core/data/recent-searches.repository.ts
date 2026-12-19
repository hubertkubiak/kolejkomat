import { Injectable, inject } from '@angular/core';
import { SearchQuery } from '../domain/models';
import { KvStore } from '../platform/kv-store';
import { ListStore } from './list-store';

export interface RecentSearch {
  id: string;
  query: SearchQuery;
  at: number;
}

export function queryId(q: Pick<SearchQuery, 'target' | 'child' | 'urgent'>): string {
  return `${q.target.key}|${q.child ?? '-'}|${q.urgent ? 2 : 1}`;
}

@Injectable({ providedIn: 'root' })
export class RecentSearchesRepository {
  private readonly store = new ListStore<RecentSearch>(inject(KvStore), 'recent.v1');
  readonly recent = this.store.items;

  load(): Promise<void> {
    return this.store.load();
  }

  async add(query: SearchQuery): Promise<void> {
    const id = queryId(query);
    await this.store.update((list) => [{ id, query, at: Date.now() }, ...list.filter((r) => r.id !== id)].slice(0, 5));
  }

  async remove(id: string): Promise<void> {
    await this.store.update((list) => list.filter((r) => r.id !== id));
  }

  async clear(): Promise<void> {
    await this.store.set([]);
  }
}
