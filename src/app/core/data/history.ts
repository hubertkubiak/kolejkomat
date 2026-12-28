import { plural } from '../util/format';

/** One check of a watched search or place: the shortest wait seen then. */
export interface HistoryPoint {
  at: number;
  days: number | null;
}

/** Points kept per watch: about three months of daily checks. */
export const HISTORY_MAX = 90;
/** The trend line looks back this far. */
export const TREND_WINDOW_DAYS = 30;

const DAY_MS = 24 * 60 * 60 * 1000;

function dayKey(at: number): string {
  const d = new Date(at);
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
}

/** Adds a check, keeping one point per calendar day (the latest) and at most `max` points. */
export function addHistoryPoint(history: readonly HistoryPoint[] | undefined, point: HistoryPoint, max = HISTORY_MAX): HistoryPoint[] {
  const key = dayKey(point.at);
  const rest = (history ?? []).filter((p) => dayKey(p.at) !== key);
  return [...rest, point].sort((a, b) => a.at - b.at).slice(-max);
}

/** Joins two histories (the app's and the background check's), one point per day. */
export function mergeHistory(a: readonly HistoryPoint[] | undefined, b: readonly HistoryPoint[] | undefined, max = HISTORY_MAX): HistoryPoint[] {
  let out = [...(a ?? [])];
  for (const p of b ?? []) {
    const same = out.find((q) => dayKey(q.at) === dayKey(p.at));
    if (!same || p.at > same.at) out = addHistoryPoint(out, p, max);
  }
  return out.slice(-max);
}

export type TrendDirection = 'down' | 'up' | 'flat';

export interface Trend {
  direction: TrendDirection;
  /** signed: negative = shorter */
  deltaDays: number;
  /** days between the first and the last point used */
  spanDays: number;
  /** points with a known wait inside the window, oldest first */
  points: { at: number; days: number }[];
  /** "Od 3 tygodni krócej o 12 dni" */
  label: string;
}

/**
 * How the wait changed over the last `windowDays`. Changes under 3 days or 10% count
 * as "bez większych zmian": forecasts wobble by a few days without meaning much.
 * Null with fewer than two known points or a span under two days.
 */
export function trendOf(history: readonly HistoryPoint[] | undefined, now: number = Date.now(), windowDays = TREND_WINDOW_DAYS): Trend | null {
  const points = (history ?? [])
    .filter((p): p is { at: number; days: number } => p.days !== null && p.at >= now - windowDays * DAY_MS && p.at <= now + DAY_MS)
    .sort((a, b) => a.at - b.at);
  if (points.length < 2) return null;
  const first = points[0];
  const last = points[points.length - 1];
  const spanDays = Math.round((last.at - first.at) / DAY_MS);
  if (spanDays < 2) return null;
  const deltaDays = last.days - first.days;
  const flat = Math.abs(deltaDays) < Math.max(3, first.days * 0.1);
  const direction: TrendDirection = flat ? 'flat' : deltaDays < 0 ? 'down' : 'up';
  const since = sinceLabel(spanDays);
  const n = Math.abs(deltaDays);
  const label =
    direction === 'flat'
      ? `${since} bez większych zmian`
      : `${since} ${direction === 'down' ? 'krócej' : 'dłużej'} o ${n} ${plural(n, 'dzień', 'dni', 'dni')}`;
  return { direction, deltaDays, spanDays, points, label };
}

/** "Od 5 dni", "Od 2 tygodni", "Od miesiąca" */
function sinceLabel(days: number): string {
  if (days >= 28) return 'Od miesiąca';
  if (days >= 14) {
    const w = Math.round(days / 7);
    return `Od ${w} tygodni`;
  }
  if (days >= 7) return 'Od tygodnia';
  return `Od ${days} dni`;
}
