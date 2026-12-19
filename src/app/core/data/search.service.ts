import { Injectable, inject } from '@angular/core';
import { NfzApiService } from '../api/nfz-api.service';
import { QueueDto } from '../api/nfz-dto';
import { OfflineError } from '../api/request-queue';
import { mapQueue } from '../domain/mappers';
import { QueueItem, QueueResult, SearchQuery } from '../domain/models';
import { LatLng } from '../geo/geo';
import { GeocodingService } from '../geo/geocoding.service';
import { ProvincesService } from '../geo/provinces.service';
import { applyRadius, geocodeQuery, pageBudget, planRequests, radiusKm, withDistance } from './results';

export interface SearchProgress {
  pagesDone: number;
  pagesPlanned: number;
  geocodePending: number;
}

export interface SearchOutcome {
  results: QueueResult[];
  offline: boolean;
  /** oldest fetch time among used responses */
  fetchedAt: number | null;
  /** true when the page budget stopped us before the last page */
  truncated: boolean;
  totalAvailable: number;
}

export interface SearchOptions {
  force?: boolean;
  /** 'full' geocodes addresses (UI); 'localities' only towns (background checks); 'none' uses cache only. */
  geocode?: 'full' | 'localities' | 'none';
  signal?: AbortSignal;
  onProgress?: (p: SearchProgress) => void;
  onResults?: (o: SearchOutcome) => void;
}

/**
 * Runs one search: plans requests (benefits × provinces), fetches pages within
 * the budget, maps DTOs, computes distances and geocodes missing positions.
 */
@Injectable({ providedIn: 'root' })
export class SearchService {
  private readonly api = inject(NfzApiService);
  private readonly geo = inject(GeocodingService);
  private readonly provinces = inject(ProvincesService);

  async execute(query: SearchQuery, opts: SearchOptions = {}): Promise<SearchOutcome> {
    const provinces = await this.provinces.list();
    const plan = planRequests(query, provinces);
    const budget = pageBudget(plan.length);
    const caseNo = query.urgent ? 2 : 1;
    const child = query.child;
    const center = query.location?.coords ?? null;

    const items = new Map<string, QueueItem>();
    let offline = false;
    let fetchedAt: number | null = null;
    let truncated = false;
    let totalAvailable = 0;
    let pagesDone = 0;
    let pagesPlanned = Math.min(budget, plan.length);
    let firstError: unknown = null;

    const progress = (geocodePending = 0) => opts.onProgress?.({ pagesDone, pagesPlanned, geocodePending });
    progress();

    const fetchPage = async (benefit: string, province: string | null, page: number) => {
      const res = await this.api.queues(
        { case: caseNo, benefit, province, page, limit: 25, benefitForChildren: child },
        { force: opts.force },
      );
      pagesDone++;
      offline ||= res.offline;
      fetchedAt = fetchedAt === null ? res.fetchedAt : Math.min(fetchedAt, res.fetchedAt);
      const data: QueueDto[] = Array.isArray(res.data.data) ? res.data.data : [];
      for (const dto of data) {
        // the API matches `benefit` partially: keep exact benefit only
        if (dto.attributes.benefit !== benefit) continue;
        items.set(dto.id, mapQueue(dto));
      }
      progress();
      return { hasNext: !!res.data.links?.next, count: res.data.meta?.count ?? data.length };
    };

    // Round 1: first page of every planned request (in parallel, limited by RequestQueue).
    const round1 = await Promise.all(
      plan.map((p) =>
        fetchPage(p.benefit, p.province, 1).then(
          (r) => ({ ...p, ...r, page: 1 }),
          (e) => {
            firstError ??= e;
            pagesDone++;
            return { ...p, hasNext: false, count: 0, page: 1 };
          },
        ),
      ),
    );
    totalAvailable = round1.reduce((s, r) => s + r.count, 0);
    if (opts.signal?.aborted) throw new DOMException('aborted', 'AbortError');
    if (!items.size && firstError && round1.every((r) => r.count === 0)) throw firstError;

    this.emit(items, query, center, opts, { offline, fetchedAt, truncated, totalAvailable });

    // Further pages round-robin while the budget lasts.
    let remaining = budget - plan.length;
    let open = round1.filter((r) => r.hasNext);
    pagesPlanned = Math.min(budget, plan.length + open.length);
    progress();
    while (open.length && remaining > 0) {
      const batch = open.slice(0, remaining);
      remaining -= batch.length;
      pagesPlanned = pagesDone + batch.length;
      const next = await Promise.all(
        batch.map((r) =>
          fetchPage(r.benefit, r.province, r.page + 1).then(
            (res) => ({ ...r, hasNext: res.hasNext, page: r.page + 1 }),
            () => ({ ...r, hasNext: false }),
          ),
        ),
      );
      if (opts.signal?.aborted) throw new DOMException('aborted', 'AbortError');
      open = [...next.filter((r) => r.hasNext), ...open.slice(batch.length)];
      this.emit(items, query, center, opts, { offline, fetchedAt, truncated, totalAvailable });
    }
    truncated = open.length > 0;

    // Geocoding of missing positions.
    const mode = opts.geocode ?? 'full';
    if (center && mode !== 'none') {
      await this.geocodeMissing([...items.values()], query, center, mode, opts, () =>
        this.emit(items, query, center, opts, { offline, fetchedAt, truncated, totalAvailable }),
      );
    }
    return this.emit(items, query, center, opts, { offline, fetchedAt, truncated, totalAvailable });
  }

  /** Current results with distances from API coordinates or the geocoding cache. */
  private emit(
    items: Map<string, QueueItem>,
    query: SearchQuery,
    center: LatLng | null,
    opts: SearchOptions,
    meta: Omit<SearchOutcome, 'results'>,
  ): SearchOutcome {
    const results = [...items.values()].map((i) => this.locate(i, center));
    const outcome: SearchOutcome = { ...meta, results: applyRadius(results, query.radius, !!center) };
    opts.onResults?.(outcome);
    return outcome;
  }

  locate(i: QueueItem, center: LatLng | null): QueueResult {
    if (i.coords) return withDistance(i, center, null);
    const exact = this.geo.peek(geocodeQuery(i));
    if (exact) return withDistance(i, center, exact);
    const town = this.geo.peek(i.locality);
    if (town) return withDistance(i, center, town, true);
    return withDistance(i, center, null);
  }

  private async geocodeMissing(
    items: QueueItem[],
    query: SearchQuery,
    center: LatLng,
    mode: 'full' | 'localities',
    opts: SearchOptions,
    update: () => void,
  ): Promise<void> {
    const missing = items.filter((i) => !i.coords);
    if (!missing.length) return;
    // warm the in-memory cache from IndexedDB
    await Promise.all(missing.flatMap((i) => [this.geo.cached(geocodeQuery(i)), this.geo.cached(i.locality)]));
    update();

    // Phase 1: unique towns (few lookups, gives approximate distances quickly).
    const towns = [...new Set(missing.filter((i) => this.geo.peek(geocodeQuery(i)) === undefined).map((i) => i.locality))].filter(
      (t) => t && this.geo.peek(t) === undefined,
    );
    let pending = towns.length;
    opts.onProgress?.({ pagesDone: 1, pagesPlanned: 1, geocodePending: pending });
    await runLimited(towns, 4, async (t) => {
      if (opts.signal?.aborted) return;
      await this.geo.geocode(t);
      pending--;
      opts.onProgress?.({ pagesDone: 1, pagesPlanned: 1, geocodePending: pending });
      update();
    });
    if (mode === 'localities') return;

    // Phase 2: exact addresses, only for places that may be inside the radius.
    const km = radiusKm(query.radius);
    const candidates = missing.filter((i) => {
      if (this.geo.peek(geocodeQuery(i)) !== undefined) return false;
      const loc = this.locate(i, center);
      return km === null || loc.distanceKm === null || loc.distanceKm <= km + 25;
    });
    // nearest first, so the list settles where the user looks
    candidates.sort((a, b) => (this.locate(a, center).distanceKm ?? 1e9) - (this.locate(b, center).distanceKm ?? 1e9));
    pending = candidates.length;
    opts.onProgress?.({ pagesDone: 1, pagesPlanned: 1, geocodePending: pending });
    let sinceUpdate = 0;
    await runLimited(candidates, 4, async (i) => {
      if (opts.signal?.aborted) return;
      await this.geo.geocode(geocodeQuery(i));
      pending--;
      opts.onProgress?.({ pagesDone: 1, pagesPlanned: 1, geocodePending: pending });
      if (++sinceUpdate >= 3 || pending === 0) {
        sinceUpdate = 0;
        update();
      }
    });
  }

  /** Details of a single queue (cached 12 h). */
  async queue(id: string, force = false): Promise<{ item: QueueItem; offline: boolean; fetchedAt: number }> {
    const res = await this.api.queue(id, { force });
    return { item: mapQueue(res.data.data), offline: res.offline, fetchedAt: res.fetchedAt };
  }

  isOfflineError(e: unknown): boolean {
    return e instanceof OfflineError;
  }
}

async function runLimited<T>(list: T[], limit: number, fn: (t: T) => Promise<void>): Promise<void> {
  let idx = 0;
  const workers = Array.from({ length: Math.min(limit, list.length) }, async () => {
    while (idx < list.length) {
      const item = list[idx++];
      await fn(item).catch(() => undefined);
    }
  });
  await Promise.all(workers);
}
