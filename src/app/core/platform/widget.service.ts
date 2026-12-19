import { Injectable, inject } from '@angular/core';
import { Capacitor, registerPlugin } from '@capacitor/core';
import { SettingsService } from '../data/settings.service';
import { WatchedSearch, WatchesRepository } from '../data/watches.repository';
import { deltaDays } from '../notifications/compare';

/** Local plugin: android/app/src/main/java/pl/kolejkomat/app/WidgetBridgePlugin.java */
interface WidgetBridgePlugin {
  update(options: {
    clear?: boolean;
    label?: string;
    where?: string;
    place?: string;
    days?: number | null;
    delta?: number | null;
    route?: string;
    updatedAt?: number;
  }): Promise<void>;
}
const WidgetBridge = registerPlugin<WidgetBridgePlugin>('WidgetBridge');

/**
 * Feeds the Android home-screen widget (Jetpack Glance) with the shortest wait of
 * one watched search. The widget only reads shared preferences written here.
 */
@Injectable({ providedIn: 'root' })
export class WidgetService {
  private readonly repo = inject(WatchesRepository);
  private readonly settings = inject(SettingsService);

  selected(): WatchedSearch | null {
    const list = this.repo.searches();
    const id = this.settings.settings().widgetWatchId;
    return list.find((w) => w.id === id) ?? list[list.length - 1] ?? null;
  }

  async choose(id: string): Promise<void> {
    await this.settings.update({ widgetWatchId: id });
    await this.publish();
  }

  async publish(): Promise<void> {
    if (!Capacitor.isNativePlatform()) return;
    const w = this.selected();
    try {
      if (!w) {
        await WidgetBridge.update({ clear: true });
        return;
      }
      await WidgetBridge.update({
        label: w.query.target.label,
        where: w.query.location ? `okolice: ${w.query.location.name}` : 'cała Polska',
        place: w.last?.placeName ?? '',
        days: w.last?.days ?? null,
        delta: deltaDays(w.previous?.days, w.last?.days),
        route: w.last?.queueId ? `/place/${w.last.queueId}` : '/tabs/watches',
        updatedAt: w.last?.at ?? Date.now(),
      });
    } catch {
      /* plugin missing (older build) */
    }
  }
}
