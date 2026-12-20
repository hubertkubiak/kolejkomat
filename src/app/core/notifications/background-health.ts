/**
 * Is the daily background check of watches actually running? Android may stop it
 * (battery savers, especially on Xiaomi/Huawei/Samsung), and a silent failure of the
 * main feature is worse than an honest warning.
 */

/** The task runs once a day; allow a day of slack before warning. */
export const BACKGROUND_LATE_AFTER_MS = 50 * 3600 * 1000;

export type BackgroundHealth =
  /** nothing to check (web, no watches or notifications off) */
  | 'idle'
  /** notifications are not allowed for the app (denied, or never granted) */
  | 'blocked'
  /** the check ran recently */
  | 'ok'
  /** waiting for the first run, not late yet */
  | 'pending'
  /** no run for over two days */
  | 'late';

export interface BackgroundHealthInput {
  native: boolean;
  notificationsEnabled: boolean;
  hasWatches: boolean;
  /** System permission to post notifications; 'unknown' when it cannot be read. */
  permission: 'granted' | 'denied' | 'prompt' | 'unknown';
  /** Last run of the background task (runner state), if any. */
  lastRunAt: number | null;
  /** Since when the background task is expected to run (first watch or first monitoring). */
  expectedSince: number;
  now: number;
}

export function backgroundHealth(i: BackgroundHealthInput): BackgroundHealth {
  if (!i.native || !i.notificationsEnabled || !i.hasWatches) return 'idle';
  // after one refusal Android reports "prompt with rationale", yet nothing is shown
  if (i.permission === 'denied' || i.permission === 'prompt') return 'blocked';
  if (i.lastRunAt !== null && i.now - i.lastRunAt <= BACKGROUND_LATE_AFTER_MS) return 'ok';
  // no recent run: only late once the task had a fair chance to run since `expectedSince`
  return i.now - i.expectedSince > BACKGROUND_LATE_AFTER_MS ? 'late' : 'pending';
}
