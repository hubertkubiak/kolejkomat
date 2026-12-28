import { Injectable, inject, signal } from '@angular/core';
import { displayName } from '../domain/mappers';
import { QueueResult } from '../domain/models';
import { bestResult, radiusLabel } from '../data/results';
import { SearchService } from '../data/search.service';
import { SettingsService } from '../data/settings.service';
import { WatchCheck, WatchedPlace, WatchedSearch, WatchesRepository } from '../data/watches.repository';
import { KvStore } from '../platform/kv-store';
import { BackgroundSyncService } from './background-sync.service';
import { isQueueGone } from '../api/request-queue';
import { addHistoryPoint, mergeHistory } from '../data/history';
import { forWhomLabel } from '../data/people';
import { compareSnapshots, nextReference, significantDrop } from './compare';
import { hashId, NotificationsService } from './notifications.service';

const LAST_CHECK_KEY = 'watches:last-check';
const CHECK_EVERY_MS = 60 * 60 * 1000;

export function snapshotFrom(results: QueueResult[]): WatchCheck {
  const best = bestResult(results);
  return {
    at: Date.now(),
    days: best?.wait.days ?? null,
    queueId: best?.id ?? null,
    placeName: best ? displayName(best) : null,
    queueIds: results.map((r) => r.id),
    count: results.length,
  };
}

export function coordsMap(results: QueueResult[]): Record<string, [number, number]> {
  const out: Record<string, [number, number]> = {};
  for (const r of results) if (r.coords && !r.approxLocation) out[r.id] = [r.coords.lat, r.coords.lng];
  return out;
}

/**
 * Checks watched searches and watched places (on app start/resume and on demand),
 * sends "shorter wait" notifications and keeps the background runner in sync.
 */
@Injectable({ providedIn: 'root' })
export class WatchCheckerService {
  private readonly repo = inject(WatchesRepository);
  private readonly search = inject(SearchService);
  private readonly settings = inject(SettingsService);
  private readonly notifications = inject(NotificationsService);
  private readonly kv = inject(KvStore);
  private readonly bg = inject(BackgroundSyncService);

  readonly checking = signal(false);
  readonly lastCheckAt = signal<number | null>(null);
  private running: Promise<void> | null = null;

  async checkIfDue(): Promise<void> {
    const last = (await this.kv.get<number>(LAST_CHECK_KEY)) ?? 0;
    this.lastCheckAt.set(last || null);
    if (Date.now() - last < CHECK_EVERY_MS) return;
    await this.checkAll();
  }

  checkAll(force = false): Promise<void> {
    this.running ??= this.doCheckAll(force).finally(() => (this.running = null));
    return this.running;
  }

  private async doCheckAll(force: boolean): Promise<void> {
    await this.repo.load();
    const searches = this.repo.searches();
    const places = this.repo.places();
    if (!searches.length && !places.length) return;
    this.checking.set(true);
    try {
      await this.mergeRunnerState();
      for (const w of this.repo.searches()) await this.checkSearch(w, force).catch(() => undefined);
      for (const p of this.repo.places()) await this.checkPlace(p, force).catch(() => undefined);
      const now = Date.now();
      await this.kv.set(LAST_CHECK_KEY, now);
      this.lastCheckAt.set(now);
      await this.bg.sync();
    } finally {
      this.checking.set(false);
    }
  }

  /** Adopt snapshots the background runner made while the app was closed. */
  private async mergeRunnerState(): Promise<void> {
    const state = await this.bg.pullState();
    if (!state) return;
    for (const w of this.repo.searches()) {
      const r = state.searches?.[w.id];
      if (r && (!w.last || r.at > w.last.at)) {
        const snap: WatchCheck = { at: r.at, days: r.days, queueId: r.queueId, placeName: r.placeName ?? w.last?.placeName ?? null, queueIds: r.queueIds ?? [], count: r.count ?? 0 };
        await this.repo.updateSearch(w.id, {
          previous: w.last,
          last: snap,
          history: mergeHistory(w.history, r.history),
          ...(r.refDays !== undefined ? { refDays: r.refDays } : {}),
        });
      }
    }
    for (const p of this.repo.places()) {
      const r = state.places?.[p.id];
      if (r && (!p.checkedAt || r.at > p.checkedAt)) {
        await this.repo.updatePlace(p.id, {
          previousDays: p.lastDays,
          lastDays: r.days,
          checkedAt: r.at,
          history: mergeHistory(p.history, r.history),
          gone: r.gone ? (p.gone ?? r.at) : null,
          ...(r.refDays !== undefined ? { refDays: r.refDays } : {}),
        });
      }
    }
  }

  async checkSearch(w: WatchedSearch, force = false): Promise<WatchCheck> {
    const outcome = await this.search.execute(w.query, { force, geocode: 'localities' });
    if (outcome.offline) return w.last ?? snapshotFrom(outcome.results);
    const snap = snapshotFrom(outcome.results);
    const ref = referenceOf(w.refDays, w.last?.days);
    const reason = compareSnapshots(w.last, snap, this.settings.settings().thresholds, ref);
    const notify = !!reason && this.settings.settings().notificationsEnabled;
    if (notify) {
      const where = w.query.location ? `w okolicy: ${w.query.location.name}` : 'w Polsce';
      const was = ref !== null ? ` (było ${ref})` : '';
      await this.notifications.notify({
        id: hashId('watch:' + w.id),
        title: `${forWhomLabel(w.query.target.label, w.query.forWhom)}: ${reason === 'new-place' ? 'nowe miejsce z krótszym terminem' : 'krótszy termin'}`,
        body: `${w.query.target.label} ${where}: teraz ok. ${snap.days} dni${was} · ${snap.placeName ?? ''}`.trim(),
        route: snap.queueId ? `/place/${snap.queueId}` : '/tabs/watches',
      });
    }
    await this.repo.updateSearch(w.id, {
      previous: w.last,
      last: snap,
      coords: coordsMap(outcome.results),
      refDays: w.last ? nextReference(ref, snap.days, notify) : snap.days,
      history: addHistoryPoint(w.history, { at: snap.at, days: snap.days }),
    });
    return snap;
  }

  async checkPlace(p: WatchedPlace, force = false): Promise<void> {
    let fetched: Awaited<ReturnType<SearchService['queue']>>;
    try {
      fetched = await this.search.queue(p.id, force);
    } catch (e) {
      // NFZ no longer publishes the queue: say so on the watch instead of failing every day
      if (isQueueGone(e)) await this.repo.updatePlace(p.id, { gone: p.gone ?? Date.now(), checkedAt: Date.now() });
      return;
    }
    const { item, offline } = fetched;
    if (offline) return;
    const days = item.wait.days;
    const ref = referenceOf(p.refDays, p.lastDays);
    const notify = significantDrop(ref, days, this.settings.settings().thresholds) && this.settings.settings().notificationsEnabled;
    if (notify) {
      await this.notifications.notify({
        id: hashId('place:' + p.id),
        title: p.forWhom ? `${p.forWhom.name}: krótszy termin w obserwowanej placówce` : 'Krótszy termin w obserwowanej placówce',
        body: `${displayName(item)}, ${item.benefitLabel.toLowerCase()}: teraz ok. ${days} dni (było ${ref})`,
        route: `/place/${p.id}`,
      });
    }
    await this.repo.updatePlace(p.id, {
      item,
      previousDays: p.lastDays,
      lastDays: days,
      checkedAt: Date.now(),
      refDays: nextReference(ref, days, notify),
      history: addHistoryPoint(p.history, { at: Date.now(), days }),
      gone: null,
    });
  }

  /**
   * Debug: pretend the stored value was much higher, then re-check.
   * Acceptance criterion: this must produce a notification.
   */
  async simulateDrop(w: WatchedSearch): Promise<void> {
    const base = w.last?.days ?? 10;
    const fake: WatchCheck = { ...(w.last ?? snapshotFrom([])), days: Math.max(base * 3, base + 30), queueIds: w.last?.queueIds ?? [] };
    await this.repo.updateSearch(w.id, { last: fake, refDays: fake.days });
    const updated = this.repo.searches().find((x) => x.id === w.id);
    if (updated) await this.checkSearch(updated, false);
  }

  async simulatePlaceDrop(p: WatchedPlace): Promise<void> {
    const base = p.lastDays ?? 10;
    const fake = Math.max(base * 3, base + 30);
    await this.repo.updatePlace(p.id, { lastDays: fake, refDays: fake });
    const updated = this.repo.places().find((x) => x.id === p.id);
    if (updated) await this.checkPlace(updated, false);
  }

  describe(w: WatchedSearch): string {
    return [w.query.location?.name ?? 'cała Polska', w.query.location ? radiusLabel(w.query.radius) : null].filter(Boolean).join(' · ');
  }
}

/** The stored reference, or the last check for watches saved before references existed. */
function referenceOf(refDays: number | null | undefined, lastDays: number | null | undefined): number | null {
  return refDays !== undefined ? refDays : (lastDays ?? null);
}
