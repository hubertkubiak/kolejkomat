import { Component, computed, inject } from '@angular/core';
import { HistoryPoint, Trend, trendOf } from '../../core/data/history';
import { TrendLineComponent } from '../../shared/trend-line.component';
import { Router } from '@angular/router';
import {
  AlertController,
  IonButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonIcon,
  IonRefresher,
  IonRefresherContent,
  IonTitle,
  IonToolbar,
  ToastController,
} from '@ionic/angular';
import { MAX_WATCHED_PLACES, MAX_WATCHES } from '../../core/data/results';
import { SearchStore } from '../../core/data/search.store';
import { SettingsService } from '../../core/data/settings.service';
import { WatchedPlace, WatchedSearch, WatchesRepository } from '../../core/data/watches.repository';
import { displayName } from '../../core/domain/mappers';
import { CHILD_AGE_LABELS } from '../../core/domain/models';
import { BackgroundSyncService } from '../../core/notifications/background-sync.service';
import { deltaDays } from '../../core/notifications/compare';
import { WatchCheckerService } from '../../core/notifications/watch-checker.service';
import { parsePcus } from '../../core/util/pcus';
import { WidgetService } from '../../core/platform/widget.service';
import { BackgroundHealthService } from '../../core/notifications/background-health.service';
import { DeviceSupportService, DONT_KILL_MY_APP_URL } from '../../core/platform/device-support';
import { ReviewService } from '../../core/platform/review.service';
import { ActionsService } from '../../core/platform/actions.service';
import { NotificationsService } from '../../core/notifications/notifications.service';
import { Capacitor } from '@capacitor/core';
import { EmptyStateComponent } from '../../shared/empty-state.component';
import { WaitBadgeComponent } from '../../shared/wait-badge.component';

@Component({
  selector: 'k-watches',
  imports: [TrendLineComponent, IonHeader, IonToolbar, IonTitle, IonButtons, IonButton, IonIcon, IonContent, IonRefresher, IonRefresherContent, EmptyStateComponent, WaitBadgeComponent],
  templateUrl: './watches.page.html',
  styleUrl: './watches.page.scss',
})
export class WatchesPage {
  private readonly router = inject(Router);
  private readonly repo = inject(WatchesRepository);
  private readonly store = inject(SearchStore);
  private readonly bg = inject(BackgroundSyncService);
  private readonly alert = inject(AlertController);
  private readonly toast = inject(ToastController);
  readonly checker = inject(WatchCheckerService);
  readonly settings = inject(SettingsService);
  readonly widget = inject(WidgetService);
  readonly health = inject(BackgroundHealthService);
  private readonly device = inject(DeviceSupportService);
  private readonly review = inject(ReviewService);
  private readonly actions = inject(ActionsService);
  private readonly notifications = inject(NotificationsService);
  readonly native = Capacitor.isNativePlatform();

  readonly searches = this.repo.searches;
  readonly places = this.repo.places;
  readonly maxWatches = MAX_WATCHES;
  readonly maxPlaces = MAX_WATCHED_PLACES;
  readonly empty = computed(() => !this.searches().length && !this.places().length);
  readonly debug = computed(() => this.settings.settings().debug);
  readonly lastCheck = computed(() => {
    const t = this.checker.lastCheckAt();
    return t ? new Date(t).toLocaleString('pl-PL', { day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' }) : null;
  });

  readonly bgLastRun = computed(() => {
    const t = this.health.lastRunAt();
    return t ? new Date(t).toLocaleString('pl-PL', { day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' }) : null;
  });

  ionViewDidEnter(): void {
    void this.health.refresh();
    // a good moment for a review: a watched wait got shorter
    const drop = [...this.searches().map((w) => this.delta(w.previous?.days, w.last?.days)), ...this.places().map((p) => this.delta(p.previousDays, p.lastDays))].some(
      (d) => d !== null && d < 0,
    );
    if (drop) setTimeout(() => void this.review.maybeAsk(), 1500);
  }

  async runBackgroundNow(): Promise<void> {
    const ok = await this.bg.runNow();
    await this.health.refresh();
    const t = await this.toast.create({ message: ok ? 'Zadanie w tle wykonane.' : 'Nie udało się uruchomić zadania w tle.', duration: 2500 });
    await t.present();
  }

  /** Asks again while Android allows it, otherwise opens the app's system settings. */
  async enableNotifications(): Promise<void> {
    if (!(await this.notifications.ensurePermission())) await this.openAppSettings();
    await this.health.refresh();
  }

  async openAppSettings(): Promise<void> {
    if (!(await this.device.openAppSettings())) this.openDontKill();
  }

  openDontKill(): void {
    this.actions.open(DONT_KILL_MY_APP_URL);
  }

  /** The queue is gone: the same benefit around the current area. */
  searchInstead(p: WatchedPlace, e: Event): void {
    e.stopPropagation();
    this.store.searchBenefit(p.item);
    void this.router.navigate(['/results']);
  }

  trend(history: HistoryPoint[] | undefined): Trend | null {
    return trendOf(history);
  }

  waitOf(days: number | null | undefined) {
    return parsePcus(days === null || days === undefined ? '' : `${days} dni`);
  }

  delta(prev: number | null | undefined, curr: number | null | undefined): number | null {
    return deltaDays(prev, curr);
  }

  searchMeta(w: WatchedSearch): string {
    const parts = [w.query.forWhom ? `dla: ${w.query.forWhom.name}` : null, this.checker.describe(w)].filter((x): x is string => !!x);
    if (w.query.urgent) parts.push('pilne');
    if (w.query.child) parts.push(`dziecko ${CHILD_AGE_LABELS[w.query.child]}`);
    return parts.join(' · ');
  }

  checkedAt(t: number | null | undefined): string {
    return t ? new Date(t).toLocaleString('pl-PL', { day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—';
  }

  placeName(p: WatchedPlace): string {
    return displayName(p.item);
  }

  async refresh(ev?: CustomEvent): Promise<void> {
    await this.checker.checkAll(true);
    (ev?.target as HTMLIonRefresherElement | undefined)?.complete();
  }

  openSearch(w: WatchedSearch): void {
    void this.store.run(w.query);
    void this.router.navigate(['/results']);
  }

  openPlace(p: WatchedPlace): void {
    void this.router.navigate(['/place', p.id], { state: { item: { ...p.item, distanceKm: null } } });
  }

  openBest(w: WatchedSearch, e: Event): void {
    e.stopPropagation();
    if (w.last?.queueId) void this.router.navigate(['/place', w.last.queueId]);
  }

  async removeSearch(w: WatchedSearch, e: Event): Promise<void> {
    e.stopPropagation();
    if (!(await this.confirm(`Przestać obserwować „${w.query.target.label}”?`))) return;
    await this.repo.removeSearch(w.id);
    await this.bg.sync();
  }

  async removePlace(p: WatchedPlace, e: Event): Promise<void> {
    e.stopPropagation();
    if (!(await this.confirm(`Wyłączyć powiadomienia dla „${this.placeName(p)}”?`))) return;
    await this.repo.togglePlace(p.item);
    await this.bg.sync();
  }

  async simulate(w: WatchedSearch, e: Event): Promise<void> {
    e.stopPropagation();
    await this.checker.simulateDrop(w);
    const t = await this.toast.create({ message: 'Symulacja: zapisano wyższą wartość i sprawdzono ponownie.', duration: 2500 });
    await t.present();
  }

  async simulatePlace(p: WatchedPlace, e: Event): Promise<void> {
    e.stopPropagation();
    await this.checker.simulatePlaceDrop(p);
  }

  isOnWidget(w: WatchedSearch): boolean {
    return this.widget.selected()?.id === w.id;
  }

  async showOnWidget(w: WatchedSearch, e: Event): Promise<void> {
    e.stopPropagation();
    await this.widget.choose(w.id);
    const t = await this.toast.create({ message: 'To wyszukiwanie będzie widoczne na widżecie ekranu głównego.', duration: 2500 });
    await t.present();
  }

  goSearch(): void {
    void this.router.navigate(['/tabs/search']);
  }

  private async confirm(message: string): Promise<boolean> {
    const a = await this.alert.create({
      message,
      buttons: [
        { text: 'Anuluj', role: 'cancel' },
        { text: 'Tak', role: 'confirm' },
      ],
    });
    await a.present();
    return (await a.onDidDismiss()).role === 'confirm';
  }
}
