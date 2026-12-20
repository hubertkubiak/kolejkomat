import { Injectable, inject } from '@angular/core';
import { KvStore } from './kv-store';
import { DeviceSupportService } from './device-support';

const FIRST_USE_KEY = 'review:first-use';
const ASKED_KEY = 'review:asked';

const DAY_MS = 24 * 3600 * 1000;
/** Let people use the app for a few days before asking. */
export const REVIEW_MIN_AGE_MS = 3 * DAY_MS;
/** Our own spacing on top of Google Play's quota. */
export const REVIEW_SPACING_MS = 90 * DAY_MS;
export const REVIEW_MAX_ASKS = 3;

/** Pure rule, see ReviewService.maybeAsk(). */
export function shouldAskForReview(firstUse: number, asked: number[], now: number): boolean {
  if (now - firstUse < REVIEW_MIN_AGE_MS) return false;
  if (asked.length >= REVIEW_MAX_ASKS) return false;
  const last = asked.length ? Math.max(...asked) : 0;
  return now - last >= REVIEW_SPACING_MS;
}

/**
 * Google Play in-app review at good moments only (a visit booked, a shorter wait
 * found). Play's guidelines forbid asking "do you like the app?" first, so we just
 * open the native card; Play may still decide not to show it.
 */
@Injectable({ providedIn: 'root' })
export class ReviewService {
  private readonly kv = inject(KvStore);
  private readonly device = inject(DeviceSupportService);

  /** Called on app start: remembers the first day of use. */
  async init(): Promise<void> {
    if (!(await this.kv.get<number>(FIRST_USE_KEY))) await this.kv.set(FIRST_USE_KEY, Date.now());
  }

  async maybeAsk(): Promise<void> {
    if (!this.device.native) return;
    const now = Date.now();
    const firstUse = (await this.kv.get<number>(FIRST_USE_KEY)) ?? now;
    const asked = (await this.kv.get<number[]>(ASKED_KEY)) ?? [];
    if (!shouldAskForReview(firstUse, asked, now)) return;
    await this.kv.set(ASKED_KEY, [...asked, now]);
    await this.device.requestReview();
  }
}
