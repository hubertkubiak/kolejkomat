import { Component, ElementRef, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import {
  IonBackButton,
  IonBadge,
  IonButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonIcon,
  IonLabel,
  IonModal,
  IonProgressBar,
  IonRefresher,
  IonRefresherContent,
  IonSegment,
  IonSegmentButton,
  IonSelect,
  IonSelectOption,
  IonTitle,
  IonToolbar,
  ModalController,
  ToastController,
} from '@ionic/angular';
import { BenefitsRepository } from '../../core/data/benefits.repository';
import { CerRepository, cerEntryForBenefits, cerOnlyEntryForTerm } from '../../core/data/cer';
import { effectiveBenefits, radiusLabel } from '../../core/data/results';
import { daysLabel, travelTradeoff, widenSuggestion } from '../../core/data/travel';
import { SearchStore } from '../../core/data/search.store';
import { WatchesRepository, WatchLimitError } from '../../core/data/watches.repository';
import { QueueResult, ResultFilters, SortMode, CHILD_AGE_LABELS, RadiusOption } from '../../core/domain/models';
import { snapshotFrom, coordsMap } from '../../core/notifications/watch-checker.service';
import { BackgroundSyncService } from '../../core/notifications/background-sync.service';
import { NotificationsService } from '../../core/notifications/notifications.service';
import { ActionsService } from '../../core/platform/actions.service';
import { CoachService } from '../../core/platform/coach.service';
import { formatDate, localIsoDate, plural } from '../../core/util/format';
import { CerNoticeComponent } from '../../shared/cer-notice.component';
import { EmptyStateComponent } from '../../shared/empty-state.component';
import { PlaceCardComponent } from '../../shared/place-card.component';
import { SkeletonCardComponent } from '../../shared/skeleton-card.component';
import { TravelTradeoffComponent } from '../../shared/travel-tradeoff.component';
import { ResultsMapComponent } from '../map/results-map.component';
import { FiltersSheetComponent } from './filters-sheet.component';

@Component({
  selector: 'k-results',
  imports: [
    IonHeader,
    IonToolbar,
    IonTitle,
    IonButtons,
    IonBackButton,
    IonButton,
    IonIcon,
    IonContent,
    IonSegment,
    IonSegmentButton,
    IonLabel,
    IonSelect,
    IonSelectOption,
    IonProgressBar,
    IonBadge,
    IonRefresher,
    IonRefresherContent,
    IonModal,
    PlaceCardComponent,
    CerNoticeComponent,
    TravelTradeoffComponent,
    SkeletonCardComponent,
    EmptyStateComponent,
    ResultsMapComponent,
  ],
  templateUrl: './results.page.html',
  styleUrl: './results.page.scss',
})
export class ResultsPage {
  private readonly router = inject(Router);
  private readonly modal = inject(ModalController);
  private readonly toast = inject(ToastController);
  private readonly watches = inject(WatchesRepository);
  private readonly bg = inject(BackgroundSyncService);
  private readonly notifications = inject(NotificationsService);
  private readonly actions = inject(ActionsService);
  private readonly benefits = inject(BenefitsRepository);
  private readonly cer = inject(CerRepository);
  readonly store = inject(SearchStore);
  private readonly coach = inject(CoachService);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  readonly view = signal<'list' | 'map'>('list');
  readonly selected = signal<QueueResult | null>(null);
  readonly skeletons = [1, 2, 3, 4];

  readonly query = this.store.query;
  readonly hasCenter = computed(() => !!this.query()?.location?.coords);
  readonly results = this.store.results;
  /** e-Rejestracja card: the searched service is (partly) booked through CeR */
  readonly cerEntry = computed(() => {
    const q = this.query();
    if (!q) return null;
    const entries = this.cer.data().entries;
    return cerEntryForBenefits(effectiveBenefits(q), entries) ?? cerOnlyEntryForTerm(q.target.label, entries);
  });
  /**
   * "Czy warto dojechać?" — once the NFZ pages are in. Distances still being worked out
   * (slow in the browser) only add places later; the card uses the ones known so far.
   */
  readonly tradeoff = computed(() => {
    const p = this.store.progress();
    const pagesIn = this.store.status() === 'done' && p.pagesDone >= p.pagesPlanned;
    return this.hasCenter() && pagesIn ? travelTradeoff(this.results(), Date.now(), this.query()?.location?.nfzLocality ?? null) : null;
  });
  /** "Poszukaj dalej": long waits (or nothing) within the radius, and no other town on the card */
  readonly widen = computed(() => {
    const q = this.query();
    const p = this.store.progress();
    if (!q?.location || this.tradeoff() || this.store.status() !== 'done' || p.pagesDone < p.pagesPlanned) return null;
    return widenSuggestion(this.results(), q.radius);
  });
  readonly widenText = computed(() => {
    const w = this.widen();
    const q = this.query();
    if (!w || !q) return '';
    const where = `W promieniu ${radiusLabel(q.radius)}`;
    return w.bestDays === null ? `${where} nie znaleźliśmy tej usługi.` : `${where} najkrótszy termin to ${daysLabel(w.bestDays)}.`;
  });

  /** Same search, larger radius. */
  widenTo(r: RadiusOption): void {
    const q = this.query();
    if (!q) return;
    this.store.radiusOverride.set(r);
    void this.store.run({ ...q, radius: r });
  }

  radiusName(r: RadiusOption): string {
    return radiusLabel(r);
  }

  readonly cerPlaces = computed(() => this.results().filter((r) => r.inCer).length);
  readonly mapResults = computed(() => this.results().filter((r) => r.coords));
  readonly withoutCoords = computed(() => this.results().length - this.mapResults().length);

  readonly title = computed(() => this.query()?.target.label ?? 'Wyniki');
  readonly subtitle = computed(() => {
    const q = this.query();
    if (!q) return '';
    const n = this.results().length;
    const where = !q.location || q.radius === 'country' ? 'cała Polska' : `${q.location.name} · ${radiusLabel(q.radius)}`;
    const extras = [q.urgent ? 'pilne' : null, q.child ? `dziecko ${CHILD_AGE_LABELS[q.child]}` : null].filter(Boolean);
    const forWhom = q.forWhom ? [`dla: ${q.forWhom.name}`] : [];
    return [...forWhom, `${n} ${plural(n, 'miejsce', 'miejsca', 'miejsc')}`, where, ...extras].join(' · ');
  });
  readonly officialNames = computed(() => {
    const q = this.query();
    if (!q) return '';
    const names = q.child && q.target.kidsBenefits?.length ? q.target.kidsBenefits : q.target.benefits;
    return names.join(' · ');
  });
  readonly loading = computed(() => this.store.status() === 'loading');
  readonly showSkeleton = computed(() => this.loading() && !this.store.raw().length);
  readonly progressValue = computed(() => {
    const p = this.store.progress();
    return p.pagesPlanned ? Math.min(1, p.pagesDone / p.pagesPlanned) : 0;
  });
  readonly fetchedLabel = computed(() => {
    const t = this.store.fetchedAt();
    if (!t) return '';
    const d = new Date(t);
    return `${formatDate(localIsoDate(d))}, ${d.toTimeString().slice(0, 5)}`;
  });
  readonly isWatched = computed(() => {
    const q = this.query();
    this.watches.searches();
    return q ? this.watches.isWatched(q) : false;
  });
  readonly emptyHint = computed(() => {
    const q = this.query();
    if (this.store.activeFilterCount()) return 'Żadne miejsce nie spełnia wybranych filtrów. Spróbuj je poluzować.';
    if (q && typeof q.radius === 'number') return 'Zwiększ promień wyszukiwania albo sprawdź podobne świadczenia.';
    return 'Spróbuj podobnego świadczenia albo wyszukaj bez opcji „pilne” / „dla dziecka”.';
  });

  constructor() {
    void this.cer.load();
    if (!this.store.query()) void this.router.navigate(['/tabs/search'], { replaceUrl: true });
  }

  noReferral(r: QueueResult): boolean {
    return this.benefits.isNoReferral(r.benefit);
  }

  showBenefit(): boolean {
    const q = this.query();
    return !!q && (q.target.benefits.length > 1 || (q.target.kidsBenefits?.length ?? 0) > 1);
  }

  setSort(mode: SortMode): void {
    this.store.sort.set(mode);
  }

  async openFilters(): Promise<void> {
    const m = await this.modal.create({
      component: FiltersSheetComponent,
      componentProps: { filters: this.store.filters() },
      breakpoints: [0, 0.75, 1],
      initialBreakpoint: 0.75,
      // let the content scroll at 75 % too: on desktop the sheet cannot be dragged up easily
      expandToScroll: false,
      cssClass: 'sheet-modal',
    });
    await m.present();
    const { data, role } = await m.onWillDismiss<ResultFilters>();
    if (role === 'apply' && data) this.store.filters.set(data);
  }

  open(r: QueueResult): void {
    this.selected.set(null);
    void this.router.navigate(['/place', r.id], { state: { item: r } });
  }

  retry(): void {
    const q = this.query();
    if (q) void this.store.run(q, { force: true });
  }

  ionViewDidEnter(): void {
    // first results: how to get notified, and that booking happens by phone
    this.coach.offerWhenReady('results-bell', this.host.nativeElement, '[data-cy=watch-search-header]', 30000);
    this.coach.offerWhenReady('results-call', this.host.nativeElement, 'k-place-card ion-button[color="tertiary"]', 30000);
  }

  ionViewWillLeave(): void {
    this.coach.leave();
  }

  async refresh(ev: CustomEvent): Promise<void> {
    const q = this.query();
    if (q) await this.store.run(q, { force: true });
    (ev.target as HTMLIonRefresherElement).complete();
  }

  async watch(): Promise<void> {
    const q = this.query();
    if (!q) return;
    if (this.isWatched()) {
      await this.watches.removeSearch(WatchesRepository.watchId(q));
      await this.bg.sync();
      await this.showToast('Przestano obserwować to wyszukiwanie.');
      return;
    }
    try {
      const w = await this.watches.addSearch(q, snapshotFrom(this.store.raw()));
      await this.watches.updateSearch(w.id, { coords: coordsMap(this.store.raw()) });
      await this.actions.tap('medium');
      await this.notifications.ensurePermission();
      await this.bg.sync();
      await this.showToast('Obserwujesz to wyszukiwanie. Damy znać, gdy w okolicy pojawi się wyraźnie krótszy termin.');
    } catch (e) {
      await this.showToast(e instanceof WatchLimitError ? e.message : 'Nie udało się zapisać obserwowania.');
    }
  }

  howItWorks(): void {
    void this.router.navigate(['/how-it-works']);
  }

  private async showToast(message: string): Promise<void> {
    const t = await this.toast.create({ message, duration: 3000, position: 'bottom' });
    await t.present();
  }
}
