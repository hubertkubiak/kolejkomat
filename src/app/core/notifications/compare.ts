/**
 * Pure decision logic for "the wait got shorter" notifications.
 * Kept free of Angular so it can be unit-tested and mirrored in the background runner.
 */

export interface DropThresholds {
  /** Minimal relative drop, 0–100 (%). */
  percent: number;
  /** Minimal absolute drop in days. */
  days: number;
}

export const DEFAULT_THRESHOLDS: DropThresholds = { percent: 20, days: 7 };

export interface BestSnapshot {
  days: number | null;
  /** Queue id of the place with the shortest wait. */
  queueId: string | null;
  /** All queue ids seen in that search (to detect new places). */
  queueIds?: string[];
}

export type DropReason = 'drop' | 'new-place' | null;

/**
 * Spec 5.6: notify when the shortest wait drops by at least X% AND at least Y days
 * ("o co najmniej 20% i co najmniej 7 dni"), or when a new place appears that is
 * shorter than the previous best.
 */
export function significantDrop(prev: number | null, curr: number | null, t: DropThresholds = DEFAULT_THRESHOLDS): boolean {
  if (prev === null || curr === null) return false;
  if (curr >= prev) return false;
  const diff = prev - curr;
  const pct = prev === 0 ? 0 : (diff / prev) * 100;
  return diff >= t.days && pct >= t.percent;
}

/**
 * Compares the current check with the reference wait (see nextReference); without
 * one, with the previous check. New places are detected against the previous check.
 */
export function compareSnapshots(
  prev: BestSnapshot | null,
  curr: BestSnapshot,
  t: DropThresholds = DEFAULT_THRESHOLDS,
  refDays: number | null = prev?.days ?? null,
): DropReason {
  if (!prev) return null;
  if (significantDrop(refDays, curr.days, t)) return 'drop';
  if (
    curr.queueId &&
    prev.queueIds &&
    !prev.queueIds.includes(curr.queueId) &&
    curr.days !== null &&
    (refDays === null || curr.days < refDays)
  ) {
    return 'new-place';
  }
  return null;
}

/**
 * The wait a drop is measured against. It starts at the wait seen when watching
 * began, follows the wait up when the queue gets longer, and moves down only when
 * the user is notified. So a queue that shortens a few days at a time still
 * notifies once the total drop passes the thresholds (90 → 87 → … → 62 days).
 */
export function nextReference(ref: number | null, curr: number | null, notified: boolean): number | null {
  if (curr === null) return ref;
  if (ref === null || notified || curr > ref) return curr;
  return ref;
}

/** Signed change for UI arrows: negative = got shorter. */
export function deltaDays(prev: number | null | undefined, curr: number | null | undefined): number | null {
  if (prev === null || prev === undefined || curr === null || curr === undefined) return null;
  return curr - prev;
}
