/**
 * Age of an NFZ forecast ("date-situation-as-at"). Facilities report their queues
 * themselves; most forecasts are 1–3 weeks old, a few are not refreshed for months.
 * An old short forecast is the most misleading result, so the UI flags it and the
 * "fastest" order puts it after fresh ones.
 */

/** Forecasts older than this are flagged as possibly outdated. */
export const STALE_AFTER_DAYS = 30;

const DAY_MS = 24 * 3600 * 1000;

/** Whole days between the forecast date and `now`; null when the date is missing or invalid. */
export function dataAgeDays(iso: string | null | undefined, now: number = Date.now()): number | null {
  if (!iso) return null;
  const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return null;
  const at = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])).getTime();
  const today = new Date(now);
  const startOfToday = new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime();
  return Math.max(0, Math.round((startOfToday - at) / DAY_MS));
}

export function isStale(iso: string | null | undefined, now: number = Date.now()): boolean {
  const age = dataAgeDays(iso, now);
  return age !== null && age > STALE_AFTER_DAYS;
}

/** 47 -> "47 dni", 65 -> "2 miesięcy", 400 -> "ponad roku" (used after "sprzed"). */
export function ageLabel(days: number): string {
  if (days >= 365) return 'ponad roku';
  if (days >= 60) {
    const months = Math.floor(days / 30);
    return `${months} miesięcy`;
  }
  return `${days} dni`;
}
