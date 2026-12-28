import { Injectable, inject } from '@angular/core';
import { forWhomLabel } from '../data/people';
import { HistoryPoint } from '../data/history';
import { BackgroundRunner } from '@capacitor/background-runner';
import { Capacitor } from '@capacitor/core';
import { buildQuery, queuesParams } from '../api/nfz-api.service';
import { effectiveBenefits, planRequests, radiusKm } from '../data/results';
import { SettingsService } from '../data/settings.service';
import { WatchesRepository } from '../data/watches.repository';
import { ProvincesService } from '../geo/provinces.service';

/** Shape stored by the runner (background/runner.js) in CapacitorKV. */
export interface RunnerConfig {
  enabled: boolean;
  thresholds: { percent: number; days: number };
  searches: {
    id: string;
    label: string;
    where: string;
    /** Relative API paths with query string, page 1..n */
    paths: string[];
    benefits: string[];
    center: [number, number] | null;
    radiusKm: number | null;
    coords: Record<string, [number, number]>;
    last: { days: number | null; queueId: string | null; queueIds: string[] } | null;
    refDays: number | null;
  }[];
  places: { id: string; label: string; benefit: string; lastDays: number | null; refDays: number | null }[];
}

export interface RunnerState {
  searches: Record<
    string,
    {
      at: number;
      days: number | null;
      queueId: string | null;
      placeName?: string;
      queueIds: string[];
      count?: number;
      refDays?: number | null;
      history?: HistoryPoint[];
    }
  >;
  places: Record<string, { at: number; days: number | null; refDays?: number | null; history?: HistoryPoint[]; gone?: boolean }>;
  /** Last time the OS ran the daily task (set by runner.js). */
  lastRunAt?: number | null;
}

export const RUNNER_LABEL = 'pl.kolejkomat.app.watches';

/**
 * The background runner runs in a separate JS context without IndexedDB, so the
 * app pushes a compact copy of the watches to it (CapacitorKV) after every change.
 */
@Injectable({ providedIn: 'root' })
export class BackgroundSyncService {
  private readonly repo = inject(WatchesRepository);
  private readonly settings = inject(SettingsService);
  private readonly provinces = inject(ProvincesService);

  async buildConfig(): Promise<RunnerConfig> {
    const provinces = await this.provinces.list();
    const s = this.settings.settings();
    return {
      enabled: s.notificationsEnabled,
      thresholds: s.thresholds,
      searches: this.repo.searches().map((w) => {
        const plan = planRequests(w.query, provinces);
        const paths = plan.flatMap((p) =>
          [1, 2].slice(0, plan.length > 4 ? 1 : 2).map(
            (page) =>
              '/queues?' +
              buildQuery(queuesParams({ case: w.query.urgent ? 2 : 1, benefit: p.benefit, province: p.province, page, benefitForChildren: w.query.child })),
          ),
        );
        const c = w.query.location?.coords;
        return {
          id: w.id,
          label: forWhomLabel(w.query.target.label, w.query.forWhom),
          where: w.query.location ? `w okolicy: ${w.query.location.name}` : 'w Polsce',
          paths: paths.slice(0, 8),
          benefits: effectiveBenefits(w.query),
          center: c ? [c.lat, c.lng] : null,
          radiusKm: radiusKm(w.query.radius),
          coords: w.coords ?? {},
          last: w.last ? { days: w.last.days, queueId: w.last.queueId, queueIds: w.last.queueIds } : null,
          refDays: w.refDays !== undefined ? w.refDays : (w.last?.days ?? null),
        };
      }),
      places: this.repo.places().map((p) => ({
        id: p.id,
        label: forWhomLabel(p.item.providerLabel, p.forWhom),
        benefit: p.item.benefitLabel,
        lastDays: p.lastDays,
        refDays: p.refDays !== undefined ? p.refDays : p.lastDays,
      })),
    };
  }

  /** Snapshots taken by the runner in the background (newer ones replace the app's). */
  async pullState(): Promise<RunnerState | null> {
    if (!Capacitor.isNativePlatform()) return null;
    try {
      return (await BackgroundRunner.dispatchEvent<RunnerState>({ label: RUNNER_LABEL, event: 'getState', details: {} })) ?? null;
    } catch {
      return null;
    }
  }

  /** Debug: runs the daily task now (WorkManager refuses to run a periodic job early). */
  async runNow(): Promise<boolean> {
    if (!Capacitor.isNativePlatform()) return false;
    try {
      await BackgroundRunner.dispatchEvent({ label: RUNNER_LABEL, event: 'checkWatches', details: {} });
      return true;
    } catch {
      return false;
    }
  }

  async sync(): Promise<void> {
    if (!Capacitor.isNativePlatform()) return;
    try {
      const config = await this.buildConfig();
      await BackgroundRunner.dispatchEvent({ label: RUNNER_LABEL, event: 'syncConfig', details: { config } });
    } catch {
      /* runner not available (e.g. old WebView) — in-app checks still work */
    }
  }
}
