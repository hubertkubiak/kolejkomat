import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import {
  IonBackButton,
  IonButton,
  IonButtons,
  IonChip,
  IonContent,
  IonHeader,
  IonIcon,
  IonItem,
  IonLabel,
  IonList,
  IonProgressBar,
  IonSearchbar,
  IonSelect,
  IonSelectOption,
  IonTitle,
  IonToolbar,
} from '@ionic/angular';
import { OfflineError } from '../../core/api/request-queue';
import { BenefitsRepository } from '../../core/data/benefits.repository';
import {
  FACILITY_MIN_CHARS,
  FacilityGroup,
  cleanFacilityTerm,
  expansionLabel,
  filterFacilityQueues,
  groupFacilities,
  needsDiacriticsHint,
} from '../../core/data/facility-search';
import { FacilityOutcome, FacilitySearchService } from '../../core/data/facility-search.service';
import { SearchStore } from '../../core/data/search.store';
import { QueueResult } from '../../core/domain/models';
import { Province } from '../../core/geo/geo';
import { ProvincesService } from '../../core/geo/provinces.service';
import { KvStore } from '../../core/platform/kv-store';
import { formatDate, plural } from '../../core/util/format';
import { EmptyStateComponent } from '../../shared/empty-state.component';
import { PlaceCardComponent } from '../../shared/place-card.component';
import { SkeletonCardComponent } from '../../shared/skeleton-card.component';

const PROVINCE_KEY = 'facility:province';

type Status = 'idle' | 'loading' | 'done' | 'error';

/** Search by facility name: "Szpital Bielański", "Medicover", "przychodnia na Kopernika". */
@Component({
  selector: 'k-facility-search',
  imports: [
    IonHeader,
    IonToolbar,
    IonTitle,
    IonButtons,
    IonBackButton,
    IonButton,
    IonIcon,
    IonContent,
    IonSearchbar,
    IonSelect,
    IonSelectOption,
    IonChip,
    IonList,
    IonItem,
    IonLabel,
    IonProgressBar,
    PlaceCardComponent,
    SkeletonCardComponent,
    EmptyStateComponent,
  ],
  templateUrl: './facility-search.page.html',
  styleUrl: './facility-search.page.scss',
})
export class FacilitySearchPage implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly service = inject(FacilitySearchService);
  private readonly provincesService = inject(ProvincesService);
  private readonly benefits = inject(BenefitsRepository);
  private readonly kv = inject(KvStore);
  private readonly store = inject(SearchStore);

  readonly minChars = FACILITY_MIN_CHARS;
  readonly skeletons = [1, 2, 3];

  readonly term = signal('');
  readonly province = signal<string | null>(null);
  readonly urgent = signal(false);
  readonly provinces = signal<Province[]>([]);

  readonly status = signal<Status>('idle');
  readonly error = signal<string | null>(null);
  readonly outcome = signal<FacilityOutcome | null>(null);
  /** the term the shown results were searched for */
  readonly searchedTerm = signal('');
  readonly selectedKey = signal<string | null>(null);
  readonly filter = signal('');

  readonly canSearch = computed(() => cleanFacilityTerm(this.term()).length >= FACILITY_MIN_CHARS && !!this.province());
  readonly groups = computed<FacilityGroup[]>(() => groupFacilities(this.outcome()?.results ?? []));
  readonly selected = computed<FacilityGroup | null>(() => {
    const groups = this.groups();
    if (groups.length === 1) return groups[0];
    return groups.find((g) => g.key === this.selectedKey()) ?? null;
  });
  readonly visibleQueues = computed<QueueResult[]>(() => {
    const group = this.selected();
    if (!group) return [];
    const f = this.filter();
    const resolved = new Set<string>();
    if (f.trim().length >= 2 && this.benefits.ready()) {
      for (const s of this.benefits.engine.suggest(f, 5)) {
        for (const b of [...s.target.benefits, ...(s.target.kidsBenefits ?? [])]) resolved.add(b);
      }
    }
    return filterFacilityQueues(group.queues, f, resolved);
  });
  readonly provinceName = computed(() => this.provinces().find((p) => p.code === this.province())?.name ?? '');
  readonly expansionLabels = computed(() => (this.outcome()?.expansions ?? []).map(expansionLabel));
  readonly diacriticsHint = computed(() => needsDiacriticsHint(this.searchedTerm(), this.outcome()?.results.length ?? 0));
  readonly fetchedLabel = computed(() => {
    const ts = this.outcome()?.fetchedAt;
    if (!ts) return '';
    const d = new Date(ts);
    const day = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    return `${formatDate(day)}, ${d.toTimeString().slice(0, 5)}`;
  });

  async ngOnInit(): Promise<void> {
    void this.benefits.init();
    this.urgent.set(this.store.urgent());
    this.provinces.set(await this.provincesService.list());
    const saved = await this.kv.get<string>(PROVINCE_KEY);
    this.province.set(this.store.location()?.provinceCode ?? saved ?? null);
    const q = this.route.snapshot.queryParamMap.get('q');
    if (q) {
      this.term.set(q);
      if (this.canSearch()) void this.search();
    }
  }

  onInput(value: string): void {
    this.term.set(value);
  }

  async setProvince(code: string): Promise<void> {
    this.province.set(code);
    await this.kv.set(PROVINCE_KEY, code);
    if (this.status() === 'done' && this.canSearch()) void this.search();
  }

  toggleUrgent(): void {
    this.urgent.update((v) => !v);
    if (this.status() === 'done' && this.canSearch()) void this.search();
  }

  async search(force = false): Promise<void> {
    const province = this.province();
    if (!this.canSearch() || !province) return;
    const term = cleanFacilityTerm(this.term());
    // hide the keyboard on phones, so the results are visible
    (document.activeElement as HTMLElement | null)?.blur();
    this.status.set('loading');
    this.error.set(null);
    this.selectedKey.set(null);
    this.filter.set('');
    try {
      const outcome = await this.service.find(term, province, this.urgent(), { force });
      this.outcome.set(outcome);
      this.searchedTerm.set(term);
      this.status.set('done');
    } catch (e) {
      this.error.set(
        e instanceof OfflineError
          ? 'Brak połączenia z internetem. Sprawdź połączenie i spróbuj ponownie.'
          : 'Serwer NFZ nie odpowiada. Spróbuj ponownie za chwilę.',
      );
      this.status.set('error');
    }
  }

  choose(group: FacilityGroup): void {
    this.selectedKey.set(group.key);
    this.filter.set('');
  }

  backToList(): void {
    this.selectedKey.set(null);
    this.filter.set('');
  }

  open(r: QueueResult): void {
    void this.router.navigate(['/place', r.id], { state: { item: r } });
  }

  noReferral(r: QueueResult): boolean {
    return this.benefits.isNoReferral(r.benefit);
  }

  queuesLabel(n: number): string {
    return `${n} ${plural(n, 'świadczenie', 'świadczenia', 'świadczeń')}`;
  }

  facilitiesLabel(n: number): string {
    return `${n} ${plural(n, 'placówka', 'placówki', 'placówek')}`;
  }
}
