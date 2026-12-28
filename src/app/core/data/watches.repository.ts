import { Injectable, inject } from '@angular/core';
import { HistoryPoint } from './history';
import { PersonRef, QueueItem, SearchQuery } from '../domain/models';
import { KvStore } from '../platform/kv-store';
import { ListStore } from './list-store';
import { queryId } from './recent-searches.repository';
import { MAX_WATCHED_PLACES, MAX_WATCHES } from './results';

export interface WatchCheck {
  at: number;
  days: number | null;
  queueId: string | null;
  placeName: string | null;
  queueIds: string[];
  count: number;
}

export interface WatchedSearch {
  id: string;
  query: SearchQuery;
  createdAt: number;
  last: WatchCheck | null;
  /** The check before `last` — for the "change since last check" arrow. */
  previous: WatchCheck | null;
  /** Ids of queues coordinates known at last check (for the background runner). */
  coords?: Record<string, [number, number]>;
  /** Wait a drop is measured against (see nextReference); missing in watches saved before 1.3.1. */
  refDays?: number | null;
  /** Daily shortest waits, for the trend (see history.ts). */
  history?: HistoryPoint[];
}

export interface WatchedPlace {
  id: string;
  item: QueueItem;
  createdAt: number;
  lastDays: number | null;
  previousDays: number | null;
  checkedAt: number | null;
  /** Wait a drop is measured against (see nextReference); missing in watches saved before 1.3.1. */
  refDays?: number | null;
  /** Daily waits, for the trend (see history.ts). */
  history?: HistoryPoint[];
  /** Caregiver mode: whom the place is watched for; absent = the user. */
  forWhom?: PersonRef | null;
  /** When NFZ stopped publishing this queue (it may come back); absent while it is published. */
  gone?: number | null;
}

export class WatchLimitError extends Error {}

@Injectable({ providedIn: 'root' })
export class WatchesRepository {
  private readonly kv = inject(KvStore);
  private readonly searchStore = new ListStore<WatchedSearch>(this.kv, 'watches.v1');
  private readonly placeStore = new ListStore<WatchedPlace>(this.kv, 'watched-places.v1');
  readonly searches = this.searchStore.items;
  readonly places = this.placeStore.items;

  async load(): Promise<void> {
    await Promise.all([this.searchStore.load(), this.placeStore.load()]);
  }

  /** Watches are identified by what + where + how far. */
  static watchId(q: SearchQuery): string {
    const loc = q.location ? `${q.location.name}@${q.location.coords?.lat.toFixed(3) ?? ''},${q.location.coords?.lng.toFixed(3) ?? ''}` : 'pl';
    // a search for someone else is a separate watch, with the same id scheme as before for the user
    return `${queryId(q)}|${loc}|${q.radius}${q.forWhom ? `|for:${q.forWhom.id}` : ''}`;
  }

  isWatched(q: SearchQuery): boolean {
    const id = WatchesRepository.watchId(q);
    return this.searches().some((w) => w.id === id);
  }

  async addSearch(query: SearchQuery, initial: WatchCheck | null): Promise<WatchedSearch> {
    await this.load();
    const id = WatchesRepository.watchId(query);
    const existing = this.searches().find((w) => w.id === id);
    if (existing) return existing;
    if (this.searches().length >= MAX_WATCHES) throw new WatchLimitError(`Możesz obserwować maksymalnie ${MAX_WATCHES} wyszukiwań.`);
    const w: WatchedSearch = {
      id,
      query,
      createdAt: Date.now(),
      last: initial,
      previous: null,
      refDays: initial?.days ?? null,
      history: initial ? [{ at: initial.at, days: initial.days }] : [],
    };
    await this.searchStore.update((l) => [w, ...l]);
    return w;
  }

  async updateSearch(id: string, patch: Partial<WatchedSearch>): Promise<void> {
    await this.searchStore.update((l) => l.map((w) => (w.id === id ? { ...w, ...patch } : w)));
  }

  async removeSearch(id: string): Promise<void> {
    await this.searchStore.update((l) => l.filter((w) => w.id !== id));
  }

  isPlaceWatched(queueId: string): boolean {
    return this.places().some((p) => p.id === queueId);
  }

  async togglePlace(item: QueueItem, forWhom: PersonRef | null = null): Promise<boolean> {
    await this.load();
    if (this.isPlaceWatched(item.id)) {
      await this.placeStore.update((l) => l.filter((p) => p.id !== item.id));
      return false;
    }
    if (this.places().length >= MAX_WATCHED_PLACES) {
      throw new WatchLimitError(`Możesz obserwować maksymalnie ${MAX_WATCHED_PLACES} placówek.`);
    }
    const p: WatchedPlace = {
      id: item.id,
      item,
      createdAt: Date.now(),
      lastDays: item.wait.days,
      previousDays: null,
      checkedAt: Date.now(),
      refDays: item.wait.days,
      history: [{ at: Date.now(), days: item.wait.days }],
      ...(forWhom ? { forWhom } : {}),
    };
    await this.placeStore.update((l) => [p, ...l]);
    return true;
  }

  async updatePlace(id: string, patch: Partial<WatchedPlace>): Promise<void> {
    await this.placeStore.update((l) => l.map((p) => (p.id === id ? { ...p, ...patch } : p)));
  }

  async clear(): Promise<void> {
    await Promise.all([this.searchStore.set([]), this.placeStore.set([])]);
  }
}
