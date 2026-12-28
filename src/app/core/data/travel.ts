import { QueueResult, RadiusOption } from '../domain/models';
import { plural, prettifyName } from '../util/format';
import { isStale } from '../util/freshness';
import { normalizePl } from '../util/text';

/** Show the card only when travelling to another town saves at least this much. */
export const MIN_SAVED_DAYS = 14;
/** …and at least this share of the wait at home. */
export const MIN_SAVED_SHARE = 0.25;
/** A "middle" option must keep this share of the biggest saving. */
const MIDDLE_SHARE = 0.7;

/** home: the fastest place in the user's town (or the nearest one when the town has none) */
export type TradeoffRole = 'home' | 'middle' | 'fastest';

export interface TradeoffOption {
  role: TradeoffRole;
  item: QueueResult;
  /** "Radom" – the town of the place */
  town: string;
  /** km further than the home option */
  extraKm: number;
  /** days earlier than the home option */
  savedDays: number;
}

export interface Tradeoff {
  options: TradeoffOption[];
  /** label of the home option: "Na miejscu – Warszawa", or "Najbliżej" when the town has no place */
  homeLabel: string;
  /** "W Radomiu szybciej: jadąc 42 km dalej, dostaniesz się ok. 3 miesiące wcześniej." */
  summary: string;
}

/**
 * The town of an NFZ locality, without the district: "WARSZAWA BIELANY" → "warszawa",
 * "KRAKÓW-PODGÓRZE" → "krakow". Warsaw adds districts after a space; Kraków, Łódź,
 * Wrocław and Poznań after a hyphen. Other names stay whole ("NOWY DWÓR GDAŃSKI").
 */
export function townOf(locality: string | null | undefined): string {
  const raw = (locality ?? '').trim().toUpperCase();
  if (!raw) return '';
  return normalizePl(raw.startsWith('WARSZAWA') ? 'WARSZAWA' : raw.split('-')[0]);
}

/** "WARSZAWA BIELANY" → "Warszawa", "KRAKÓW-PODGÓRZE" → "Kraków" */
export function townLabel(locality: string | null | undefined): string {
  const raw = (locality ?? '').trim().toUpperCase();
  return prettifyName(raw.startsWith('WARSZAWA') ? 'WARSZAWA' : raw.split('-')[0]);
}

/**
 * "Czy warto dojechać?" is about going to **another town**: a few kilometres across
 * the same city is no trip worth a card. It compares the fastest place in the home
 * town (the chosen town, else the nearest place's; the nearest place when the town
 * has none) with the fastest place elsewhere and, when there is one, a place in
 * between that keeps most of the saving for a shorter trip. Only fresh forecasts
 * with a known distance count. Null when no other town is clearly faster.
 */
export function travelTradeoff(results: readonly QueueResult[], now: number = Date.now(), homeLocality: string | null = null): Tradeoff | null {
  const usable = results.filter((r) => r.distanceKm !== null && r.wait.days !== null && !isStale(r.situationDate, now));
  if (usable.length < 2) return null;
  const byDistance = [...usable].sort((a, b) => a.distanceKm! - b.distanceKm! || a.wait.days! - b.wait.days!);
  const byWait = (list: QueueResult[]) => [...list].sort((a, b) => a.wait.days! - b.wait.days! || a.distanceKm! - b.distanceKm!);

  const home = townOf(homeLocality) || townOf(byDistance[0].locality);
  const inTown = usable.filter((r) => townOf(r.locality) === home);
  const elsewhere = byDistance.filter((r) => townOf(r.locality) !== home);
  if (!elsewhere.length) return null;

  const base = inTown.length ? byWait(inTown)[0] : byDistance[0];
  const fastest = byWait(elsewhere)[0];
  const maxSaved = base.wait.days! - fastest.wait.days!;
  if (fastest.id === base.id || maxSaved < MIN_SAVED_DAYS || maxSaved < base.wait.days! * MIN_SAVED_SHARE) return null;

  const option = (role: TradeoffRole, item: QueueResult): TradeoffOption => ({
    role,
    item,
    town: townLabel(item.locality),
    extraKm: Math.max(0, Math.round(item.distanceKm! - base.distanceKm!)),
    savedDays: base.wait.days! - item.wait.days!,
  });
  const options = [option('home', base)];
  const middle = elsewhere.find(
    (r) => r.id !== fastest.id && r.distanceKm! < fastest.distanceKm! && base.wait.days! - r.wait.days! >= maxSaved * MIDDLE_SHARE,
  );
  if (middle) options.push(option('middle', middle));
  options.push(option('fastest', fastest));

  const best = options[1];
  return {
    options,
    homeLabel: inTown.length ? `Na miejscu – ${townLabel(base.locality)}` : 'Najbliżej',
    summary: `${best.town}: jadąc ${best.extraKm} km dalej, dostaniesz się ${daysLabel(best.savedDays)} wcześniej.`,
  };
}

/** "ok. 12 dni", "ok. 3 miesiące", "ponad rok" */
export function daysLabel(days: number): string {
  if (days >= 365) return 'ponad rok';
  if (days >= 60) {
    const m = Math.round(days / 30);
    return `ok. ${m} ${plural(m, 'miesiąc', 'miesiące', 'miesięcy')}`;
  }
  return `ok. ${days} ${plural(days, 'dzień', 'dni', 'dni')}`;
}

/** The best wait in the radius counts as long from this many days: worth looking further. */
export const LONG_WAIT_DAYS = 60;

export interface WidenSuggestion {
  /** shortest fresh wait in the current radius, null when nothing was found */
  bestDays: number | null;
  /** larger radii to try, nearest first */
  radii: RadiusOption[];
}

/**
 * "Poszukaj dalej": when the shortest fresh wait within a km radius is long (or
 * nothing was found), offer the next larger radii – the card "Czy warto dojechać?"
 * can only compare towns that are inside the radius.
 */
export function widenSuggestion(results: readonly QueueResult[], radius: RadiusOption, now: number = Date.now()): WidenSuggestion | null {
  if (typeof radius !== 'number') return null;
  const radii = ([25, 50, 100] as const).filter((r) => r > radius);
  if (!radii.length) return null;
  const fresh = results.filter((r) => r.wait.days !== null && !isStale(r.situationDate, now));
  const bestDays = fresh.length ? Math.min(...fresh.map((r) => r.wait.days!)) : null;
  if (bestDays !== null && bestDays < LONG_WAIT_DAYS) return null;
  if (bestDays === null && results.length) return null; // only unknown or old forecasts: widening tells nothing new
  return { bestDays, radii: [...radii].slice(-2) };
}
