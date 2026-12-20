import { AmenityKey, QueueItem, QueueResult, RadiusOption, ResultFilters, SearchQuery, SortMode } from '../domain/models';
import { haversineKm, LatLng, Province, provincesInRadius } from '../geo/geo';
import { isStale } from '../util/freshness';
import { compareWait } from '../util/pcus';

/** Max pages fetched for one search (spec 3.5: "np. max 8 stron na wyszukiwanie"). */
export const MAX_PAGES_PER_SEARCH = 8;
export const MAX_WATCHES = 10;
export const MAX_WATCHED_PLACES = 20;

export interface RequestPlanItem {
  benefit: string;
  province: string | null;
}

export function radiusKm(r: RadiusOption): number | null {
  return typeof r === 'number' ? r : null;
}

/** Effective NFZ benefit names for a query ("Dla dziecka" swaps in kids variants). */
export function effectiveBenefits(q: Pick<SearchQuery, 'target' | 'child'>): string[] {
  if (q.child && q.target.kidsBenefits?.length) return q.target.kidsBenefits;
  return q.target.benefits;
}

/** Which provinces to query for the given location and radius. `null` = whole country. */
export function provincesFor(q: Pick<SearchQuery, 'location' | 'radius'>, provinces: Province[]): (string | null)[] {
  const loc = q.location;
  if (q.radius === 'country' || !loc) return [null];
  if (q.radius === 'province') return loc.provinceCode ? [loc.provinceCode] : [null];
  if (!loc.coords) return loc.provinceCode ? [loc.provinceCode] : [null];
  const list = provincesInRadius(loc.coords, q.radius, provinces).map((p) => p.code);
  return list.length ? list : loc.provinceCode ? [loc.provinceCode] : [null];
}

export function planRequests(q: SearchQuery, provinces: Province[]): RequestPlanItem[] {
  const benefits = effectiveBenefits(q);
  const provs = provincesFor(q, provinces);
  return benefits.flatMap((benefit) => provs.map((province) => ({ benefit, province })));
}

/** Page budget: at least the first page of each request, otherwise the spec's limit. */
export function pageBudget(planSize: number): number {
  return Math.max(MAX_PAGES_PER_SEARCH, planSize);
}

export function withDistance(item: QueueItem, center: LatLng | null, coords: LatLng | null, approx = false): QueueResult {
  const c = item.coords ?? coords;
  return {
    ...item,
    coords: c,
    approxLocation: !item.coords && !!coords && approx,
    distanceKm: center && c ? haversineKm(center, c) : null,
  };
}

/**
 * Drops results outside the radius. Results without a known position are kept
 * (shown at the end of the list with "odległość nieznana").
 */
export function applyRadius(items: QueueResult[], r: RadiusOption, hasCenter: boolean): QueueResult[] {
  const km = radiusKm(r);
  if (km === null || !hasCenter) return items;
  // locality-level positions are approximate: allow a small margin
  return items.filter((i) => i.distanceKm === null || i.distanceKm <= km + (i.approxLocation ? 5 : 0));
}

export function filterResults(items: QueueResult[], f: ResultFilters): QueueResult[] {
  return items.filter((i) => {
    if (f.maxDays !== null && (i.wait.days === null || i.wait.days > f.maxDays)) return false;
    if (f.phoneOnly && !i.primaryPhone) return false;
    return f.amenities.every((a: AmenityKey) => i.amenities[a] === true);
  });
}

const byDistance = (a: QueueResult, b: QueueResult) => {
  if (a.distanceKm === null && b.distanceKm === null) return 0;
  if (a.distanceKm === null) return 1;
  if (b.distanceKm === null) return -1;
  return a.distanceKm - b.distanceKm;
};

const byAwaiting = (a: QueueResult, b: QueueResult) => {
  const aa = a.stats?.awaiting ?? null;
  const bb = b.stats?.awaiting ?? null;
  if (aa === null && bb === null) return 0;
  if (aa === null) return 1;
  if (bb === null) return -1;
  return aa - bb;
};

/**
 * Sorts results. With a centre, results of unknown distance always go last
 * (spec 5.3), then the chosen order. In "fastest" order outdated forecasts go
 * after fresh ones: an old short forecast is the most misleading result.
 */
export function sortResults(items: QueueResult[], mode: SortMode, hasCenter: boolean, now: number = Date.now()): QueueResult[] {
  const unknownLast = (a: QueueResult, b: QueueResult) =>
    hasCenter && mode !== 'nearest' ? Number(a.distanceKm === null) - Number(b.distanceKm === null) : 0;
  const stale = new Map(items.map((i) => [i, isStale(i.situationDate, now)]));
  const staleLast = (a: QueueResult, b: QueueResult) => (mode === 'fastest' ? Number(stale.get(a)) - Number(stale.get(b)) : 0);
  const primary = mode === 'nearest' ? byDistance : mode === 'fewest' ? byAwaiting : (a: QueueResult, b: QueueResult) => compareWait(a.wait, b.wait);
  return [...items].sort((a, b) => unknownLast(a, b) || staleLast(a, b) || primary(a, b) || compareWait(a.wait, b.wait) || byDistance(a, b));
}

export function bestResult(items: QueueResult[], now: number = Date.now()): QueueResult | null {
  return sortResults(items, 'fastest', false, now).find((i) => i.wait.days !== null) ?? null;
}

export function radiusLabel(r: RadiusOption): string {
  if (r === 'province') return 'całe województwo';
  if (r === 'country') return 'cała Polska';
  return `${r} km`;
}

export function geocodeQuery(i: Pick<QueueItem, 'address' | 'locality'>): string {
  return [i.address, i.locality].filter(Boolean).join(', ');
}
