import { Injectable, computed, inject, signal } from '@angular/core';
import { HttpError, OfflineError } from '../api/request-queue';
import { ChildAge, QueueResult, RadiusOption, ResultFilters, SearchQuery, SortMode, UserLocation } from '../domain/models';
import { KvStore } from '../platform/kv-store';
import { activePerson, personRef } from './people';
import { RecentSearchesRepository } from './recent-searches.repository';
import { filterResults, sortResults } from './results';
import { SearchProgress, SearchService } from './search.service';
import { SettingsService } from './settings.service';

export type SearchStatus = 'idle' | 'loading' | 'done' | 'error';

export const EMPTY_FILTERS: ResultFilters = { maxDays: null, amenities: [], phoneOnly: false };

interface LastResults {
  query: SearchQuery;
  results: QueueResult[];
  fetchedAt: number | null;
}

/** UI state of the current search (shared by the Search and Results screens). */
@Injectable({ providedIn: 'root' })
export class SearchStore {
  private readonly search = inject(SearchService);
  private readonly settings = inject(SettingsService);
  private readonly recent = inject(RecentSearchesRepository);
  private readonly kv = inject(KvStore);

  // search options chosen on the Search screen
  readonly urgent = signal(false);
  readonly child = signal<ChildAge | null>(null);
  readonly locationOverride = signal<UserLocation | null>(null);
  readonly radiusOverride = signal<RadiusOption | null>(null);
  /** caregiver mode: whom the search is for (null = the user) */
  readonly person = computed(() => activePerson(this.settings.settings()));
  // a person without a town of their own searches around the user's
  readonly location = computed(() => this.locationOverride() ?? this.person()?.location ?? this.settings.location());
  readonly radius = computed(() => this.radiusOverride() ?? (this.person()?.location ? this.person()!.radius : this.settings.radius()));

  // current results
  readonly query = signal<SearchQuery | null>(null);
  readonly status = signal<SearchStatus>('idle');
  readonly raw = signal<QueueResult[]>([]);
  readonly progress = signal<SearchProgress>({ pagesDone: 0, pagesPlanned: 0, geocodePending: 0 });
  readonly offline = signal(false);
  readonly fetchedAt = signal<number | null>(null);
  readonly truncated = signal(false);
  readonly totalAvailable = signal(0);
  readonly error = signal<string | null>(null);

  readonly sort = signal<SortMode>('fastest');
  readonly filters = signal<ResultFilters>(EMPTY_FILTERS);
  readonly activeFilterCount = computed(() => {
    const f = this.filters();
    return (f.maxDays !== null ? 1 : 0) + f.amenities.length + (f.phoneOnly ? 1 : 0);
  });

  readonly results = computed(() => {
    const hasCenter = !!this.query()?.location?.coords;
    return sortResults(filterResults(this.raw(), this.filters()), this.sort(), hasCenter);
  });

  private controller: AbortController | null = null;
  private runId = 0;

  buildQuery(target: SearchQuery['target']): SearchQuery {
    return {
      target,
      location: this.location(),
      radius: this.radius(),
      urgent: this.urgent(),
      child: this.child(),
      forWhom: personRef(this.person()),
    };
  }

  /** "Szukaj: Poradnia okulistyczna": the benefit of a place, around the current area. */
  searchBenefit(item: Pick<QueueResult, 'benefit' | 'benefitLabel'>): SearchQuery {
    const q = this.buildQuery({ key: `nfz:${item.benefit}`, label: item.benefitLabel, benefits: [item.benefit] });
    void this.run(q);
    return q;
  }

  async run(query: SearchQuery, opts: { force?: boolean } = {}): Promise<void> {
    this.controller?.abort();
    const controller = new AbortController();
    this.controller = controller;
    const id = ++this.runId;

    const sameQuery = JSON.stringify(this.query()) === JSON.stringify(query);
    this.query.set(query);
    if (!sameQuery) {
      this.raw.set([]);
      this.filters.set(EMPTY_FILTERS);
      this.sort.set('fastest');
    }
    this.status.set('loading');
    this.error.set(null);
    this.offline.set(false);
    void this.recent.add(query);

    try {
      const outcome = await this.search.execute(query, {
        force: opts.force,
        signal: controller.signal,
        onProgress: (p) => id === this.runId && this.progress.set(p),
        onResults: (o) => {
          if (id !== this.runId) return;
          this.raw.set(o.results);
          this.offline.set(o.offline);
          this.fetchedAt.set(o.fetchedAt);
          this.totalAvailable.set(o.totalAvailable);
          if (o.results.length) this.status.set('done');
        },
      });
      if (id !== this.runId) return;
      this.truncated.set(outcome.truncated);
      this.status.set('done');
      await this.kv.set<LastResults>('last-results', { query, results: outcome.results, fetchedAt: outcome.fetchedAt });
    } catch (err) {
      if (id !== this.runId || (err instanceof DOMException && err.name === 'AbortError')) return;
      // Offline without cache for this query: fall back to the last results if they match.
      const last = await this.kv.get<LastResults>('last-results');
      if (err instanceof OfflineError && last && JSON.stringify(last.query) === JSON.stringify(query)) {
        this.raw.set(last.results);
        this.fetchedAt.set(last.fetchedAt);
        this.offline.set(true);
        this.status.set('done');
        return;
      }
      this.status.set('error');
      this.error.set(friendlyError(err));
    } finally {
      if (id === this.runId) this.progress.update((p) => ({ ...p, geocodePending: 0 }));
    }
  }

  /** Last results persisted for offline use (shown on app start without internet). */
  async restoreLast(): Promise<boolean> {
    const last = await this.kv.get<LastResults>('last-results');
    if (!last) return false;
    this.query.set(last.query);
    this.raw.set(last.results);
    this.fetchedAt.set(last.fetchedAt);
    this.offline.set(true);
    this.status.set('done');
    return true;
  }
}

export function friendlyError(err: unknown): string {
  if (err instanceof OfflineError) return 'Brak połączenia z internetem i brak zapisanych danych dla tego wyszukiwania.';
  if (err instanceof HttpError) {
    if (err.status === 429) return 'Serwer NFZ jest teraz przeciążony. Spróbuj ponownie za chwilę.';
    if (err.status >= 500 || err.status === 0) return 'Serwer NFZ chwilowo nie odpowiada. Spróbuj ponownie za chwilę.';
    return `Serwer NFZ odrzucił zapytanie (${err.message}).`;
  }
  return 'Coś poszło nie tak podczas pobierania danych. Spróbuj ponownie.';
}
