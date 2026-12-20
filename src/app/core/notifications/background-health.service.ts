import { Injectable, computed, inject, signal } from '@angular/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import { SettingsService } from '../data/settings.service';
import { WatchesRepository } from '../data/watches.repository';
import { DeviceSupportService } from '../platform/device-support';
import { KvStore } from '../platform/kv-store';
import { backgroundHealth, BackgroundHealthInput } from './background-health';
import { BackgroundSyncService } from './background-sync.service';

/** When this app version first looked at the background task (older runners did not record runs). */
const MONITOR_SINCE_KEY = 'background:monitor-since';

/** State of the daily background check, shown in Obserwowane and Ustawienia. */
@Injectable({ providedIn: 'root' })
export class BackgroundHealthService {
  private readonly bg = inject(BackgroundSyncService);
  private readonly repo = inject(WatchesRepository);
  private readonly settings = inject(SettingsService);
  private readonly kv = inject(KvStore);
  private readonly device = inject(DeviceSupportService);

  readonly lastRunAt = signal<number | null>(null);
  readonly batteryOptimized = signal<boolean | null>(null);
  private readonly permission = signal<BackgroundHealthInput['permission']>('unknown');
  private readonly monitorSince = signal<number>(Date.now());
  private readonly now = signal(Date.now());

  readonly health = computed(() => {
    const watches = [...this.repo.searches(), ...this.repo.places()];
    const oldestWatch = watches.reduce((min, w) => Math.min(min, w.createdAt), Number.POSITIVE_INFINITY);
    return backgroundHealth({
      native: this.device.native,
      notificationsEnabled: this.settings.settings().notificationsEnabled,
      hasWatches: watches.length > 0,
      permission: this.permission(),
      lastRunAt: this.lastRunAt(),
      expectedSince: Math.max(oldestWatch === Number.POSITIVE_INFINITY ? this.now() : oldestWatch, this.monitorSince()),
      now: this.now(),
    });
  });

  async refresh(): Promise<void> {
    if (!this.device.native) return;
    let since = await this.kv.get<number>(MONITOR_SINCE_KEY);
    if (!since) {
      since = Date.now();
      await this.kv.set(MONITOR_SINCE_KEY, since);
    }
    this.monitorSince.set(since);
    this.now.set(Date.now());
    const [state, optimized, permission] = await Promise.all([this.bg.pullState(), this.device.batteryOptimized(), this.readPermission()]);
    this.lastRunAt.set(state?.lastRunAt ?? null);
    this.batteryOptimized.set(optimized);
    this.permission.set(permission);
  }

  private async readPermission(): Promise<BackgroundHealthInput['permission']> {
    try {
      const s = (await LocalNotifications.checkPermissions()).display;
      return s === 'granted' ? 'granted' : s === 'denied' ? 'denied' : 'prompt';
    } catch {
      return 'unknown';
    }
  }
}
