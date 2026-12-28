import { QueueResult } from '../domain/models';
import { plural } from '../util/format';
import { isStale } from '../util/freshness';

/** Show the card only when travelling further saves at least this much. */
export const MIN_SAVED_DAYS = 14;
/** …and at least this share of the nearest wait. */
export const MIN_SAVED_SHARE = 0.25;
/** A "middle" option must keep this share of the biggest saving. */
const MIDDLE_SHARE = 0.7;

export type TradeoffRole = 'nearest' | 'middle' | 'fastest';

export interface TradeoffOption {
  role: TradeoffRole;
  item: QueueResult;
  /** km further than the nearest option */
  extraKm: number;
  /** days earlier than the nearest option */
  savedDays: number;
}

export interface Tradeoff {
  options: TradeoffOption[];
  /** "Jadąc 42 km dalej, dostaniesz się ok. 3 miesiące wcześniej." */
  summary: string;
}

/**
 * "Czy warto dojechać?": compares the nearest place with the fastest one and,
 * when there is one, a place in between that keeps most of the saving for a
 * shorter trip. Only fresh forecasts with a known distance count. Null when the
 * nearest place is (about) as fast, so the card does not state the obvious.
 */
export function travelTradeoff(results: readonly QueueResult[], now: number = Date.now()): Tradeoff | null {
  const usable = results.filter((r) => r.distanceKm !== null && r.wait.days !== null && !isStale(r.situationDate, now));
  if (usable.length < 2) return null;
  const byDistance = [...usable].sort((a, b) => a.distanceKm! - b.distanceKm! || a.wait.days! - b.wait.days!);
  const nearest = byDistance[0];
  const fastest = [...usable].sort((a, b) => a.wait.days! - b.wait.days! || a.distanceKm! - b.distanceKm!)[0];
  const maxSaved = nearest.wait.days! - fastest.wait.days!;
  if (fastest.id === nearest.id || maxSaved < MIN_SAVED_DAYS || maxSaved < nearest.wait.days! * MIN_SAVED_SHARE) return null;

  const option = (role: TradeoffRole, item: QueueResult): TradeoffOption => ({
    role,
    item,
    extraKm: Math.max(0, Math.round(item.distanceKm! - nearest.distanceKm!)),
    savedDays: nearest.wait.days! - item.wait.days!,
  });
  const options = [option('nearest', nearest)];
  const middle = byDistance.find(
    (r) => r.id !== nearest.id && r.id !== fastest.id && r.distanceKm! < fastest.distanceKm! && nearest.wait.days! - r.wait.days! >= maxSaved * MIDDLE_SHARE,
  );
  if (middle) options.push(option('middle', middle));
  options.push(option('fastest', fastest));

  const best = options[1];
  return { options, summary: `Jadąc ${best.extraKm} km dalej, dostaniesz się ${daysLabel(best.savedDays)} wcześniej.` };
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
