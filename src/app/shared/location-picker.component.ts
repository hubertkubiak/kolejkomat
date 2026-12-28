import { Component, inject, OnDestroy, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Geolocation } from '@capacitor/geolocation';
import {
  IonButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonIcon,
  IonItem,
  IonLabel,
  IonList,
  IonSearchbar,
  IonSegment,
  IonSegmentButton,
  IonTitle,
  IonToolbar,
  ModalController,
} from '@ionic/angular';
import { NfzApiService } from '../core/api/nfz-api.service';
import { RadiusOption, UserLocation } from '../core/domain/models';
import { provinceAt } from '../core/geo/geo';
import { GeocodingService } from '../core/geo/geocoding.service';
import { ProvincesService } from '../core/geo/provinces.service';
import { radiusLabel } from '../core/data/results';
import { prettifyName } from '../core/util/format';

export interface LocationPickerResult {
  location: UserLocation;
  radius: RadiusOption;
}

interface LocalityOption {
  name: string;
  display: string;
  province: string;
  provinceName: string;
  county: string;
}

const RADII: { value: RadiusOption; label: string }[] = [
  { value: 10, label: '10 km' },
  { value: 25, label: '25 km' },
  { value: 50, label: '50 km' },
  { value: 100, label: '100 km' },
  { value: 'province', label: 'Województwo' },
  { value: 'country', label: 'Polska' },
];

/** Modal: choose a town (NFZ localities dictionary) or GPS, plus radius. */
@Component({
  selector: 'k-location-picker',
  imports: [
    FormsModule,
    IonHeader,
    IonToolbar,
    IonTitle,
    IonButtons,
    IonButton,
    IonContent,
    IonSearchbar,
    IonList,
    IonItem,
    IonLabel,
    IonIcon,
    IonSegment,
    IonSegmentButton,
  ],
  template: `
    <ion-header>
      <ion-toolbar>
        <ion-title>{{ heading }}</ion-title>
        <ion-buttons slot="end">
          <ion-button (click)="close()" aria-label="Zamknij" data-cy="location-close">
            <ion-icon slot="icon-only" name="close-outline" />
          </ion-button>
        </ion-buttons>
      </ion-toolbar>
    </ion-header>
    <ion-content class="ion-padding">
      @if (showRadius) {
        <p class="section-title">Promień wyszukiwania</p>
        <ion-segment [scrollable]="true" [value]="radiusKey()" (ionChange)="setRadius($any($event.detail.value))">
          @for (r of radii; track r.label) {
            <ion-segment-button [value]="key(r.value)">
              <ion-label>{{ r.label }}</ion-label>
            </ion-segment-button>
          }
        </ion-segment>
        @if (initialLocation) {
          <ion-button expand="block" (click)="keepTown()" data-cy="location-keep">
            <ion-icon slot="start" name="checkmark-outline" aria-hidden="true" />
            Gotowe: {{ initialLocation.name }} · {{ radiusText() }}
          </ion-button>
          <p class="hint">Albo wybierz poniżej inną miejscowość.</p>
        }
      }

      <p class="section-title">Miejscowość</p>
      <ion-button expand="block" fill="outline" (click)="useGps()" [disabled]="locating()">
        <ion-icon slot="start" name="locate-outline" aria-hidden="true" />
        {{ locating() ? 'Ustalam położenie…' : 'Użyj mojej lokalizacji' }}
      </ion-button>
      <p class="hint">Lokalizacja służy tylko do liczenia odległości na telefonie i nigdzie nie jest wysyłana.</p>
      @if (gpsError()) {
        <div class="notice warning" role="alert">
          <ion-icon name="alert-circle-outline" aria-hidden="true" />
          <span>{{ gpsError() }}</span>
        </div>
      }

      <ion-searchbar
        placeholder="Wpisz miejscowość, np. Kraków"
        [debounce]="300"
        [(ngModel)]="term"
        (ionInput)="searchLocalities($any($event).detail.value ?? '')"
        aria-label="Wyszukaj miejscowość"
      />
      @if (searching()) {
        <p class="hint">Szukam…</p>
      }
      <ion-list lines="full">
        @for (o of options(); track o.name + o.province) {
          <ion-item button (click)="pick(o)" [detail]="false">
            <ion-icon slot="start" name="location-outline" aria-hidden="true" />
            <ion-label>
              <h3>{{ o.display }}</h3>
              <p>woj. {{ o.provinceName }}{{ o.county ? ', pow. ' + o.county : '' }}</p>
            </ion-label>
          </ion-item>
        }
      </ion-list>
      @if (term.length >= 3 && !searching() && !options().length) {
        <p class="hint">Nie znaleziono miejscowości z placówkami NFZ o tej nazwie.</p>
      }
    </ion-content>
  `,
  styles: `
    .hint { font-size: 0.85rem; color: var(--k-muted); margin: 8px 4px 12px; }
    ion-segment { margin-bottom: 8px; }
    ion-segment-button { min-width: 84px; }
  `,
})
export class LocationPickerComponent implements OnDestroy {
  private readonly modalCtrl = inject(ModalController);
  private readonly api = inject(NfzApiService);
  private readonly geo = inject(GeocodingService);
  private readonly provinces = inject(ProvincesService);

  /** Set through ModalController componentProps (plain properties, not signal inputs). */
  initialRadius: RadiusOption = 25;
  /** Set through ModalController componentProps, e.g. "Okolica: Mama". */
  heading = 'Twoja okolica';
  showRadius = true;
  /** Set through componentProps: the town chosen so far, so the radius can change on its own. */
  initialLocation: UserLocation | null = null;

  readonly radii = RADII;
  readonly radius = signal<RadiusOption | null>(null);
  readonly options = signal<LocalityOption[]>([]);
  readonly searching = signal(false);
  readonly locating = signal(false);
  readonly gpsError = signal<string | null>(null);
  term = '';
  private searchSeq = 0;

  radiusKey = () => this.key(this.radius() ?? this.initialRadius);
  radiusText = () => radiusLabel(this.currentRadius());

  /** Keep the town, change only the radius. */
  keepTown(): void {
    if (!this.initialLocation) return;
    const radius = !this.initialLocation.coords && typeof this.currentRadius() === 'number' ? 'province' : this.currentRadius();
    void this.modalCtrl.dismiss({ location: this.initialLocation, radius } satisfies LocationPickerResult, 'confirm');
  }
  key = (r: RadiusOption) => String(r);

  setRadius(v: string): void {
    this.radius.set(/^\d+$/.test(v) ? (Number(v) as RadiusOption) : (v as RadiusOption));
  }

  private currentRadius(): RadiusOption {
    return this.radius() ?? this.initialRadius;
  }

  async searchLocalities(value: string): Promise<void> {
    const q = value.trim();
    const seq = ++this.searchSeq;
    if (q.length < 3) {
      this.options.set([]);
      return;
    }
    this.searching.set(true);
    try {
      const [res, provs] = await Promise.all([this.api.localities(q.toUpperCase()), this.provinces.list()]);
      if (seq !== this.searchSeq) return;
      const norm = q.toUpperCase();
      const list = (res.data.data ?? [])
        .map((d) => ({
          name: d.name,
          display: prettifyName(d.name),
          province: d.province ?? '',
          provinceName: provs.find((p) => p.code === d.province)?.name ?? '',
          county: prettifyName(d.county ?? ''),
        }))
        .sort((a, b) => Number(!a.name.startsWith(norm)) - Number(!b.name.startsWith(norm)) || a.name.length - b.name.length);
      this.options.set(list);
    } catch {
      if (seq === this.searchSeq) this.options.set([]);
    } finally {
      if (seq === this.searchSeq) this.searching.set(false);
    }
  }

  async pick(o: LocalityOption): Promise<void> {
    const provName = o.provinceName ? `, województwo ${o.provinceName}` : '';
    const coords = await this.geo.geocode(`${o.display}${provName}`);
    const location: UserLocation = { name: o.display, coords, provinceCode: o.province || null, nfzLocality: o.name, source: 'manual' };
    // without coordinates a km radius cannot be applied — fall back to the province
    const radius = !coords && typeof this.currentRadius() === 'number' ? 'province' : this.currentRadius();
    await this.modalCtrl.dismiss({ location, radius } satisfies LocationPickerResult, 'confirm');
  }

  async useGps(): Promise<void> {
    this.gpsError.set(null);
    this.locating.set(true);
    try {
      try {
        const perm = await Geolocation.checkPermissions();
        if (perm.coarseLocation !== 'granted' && perm.location !== 'granted') {
          await Geolocation.requestPermissions({ permissions: ['coarseLocation'] });
        }
      } catch {
        /* web: the browser asks by itself */
      }
      const pos = await Geolocation.getCurrentPosition({ enableHighAccuracy: false, timeout: 15000, maximumAge: 10 * 60 * 1000 });
      const coords = { lat: pos.coords.latitude, lng: pos.coords.longitude };
      const province = provinceAt(coords, await this.provinces.list());
      const location: UserLocation = { name: 'Moja lokalizacja', coords, provinceCode: province?.code ?? null, source: 'gps' };
      await this.modalCtrl.dismiss({ location, radius: this.currentRadius() } satisfies LocationPickerResult, 'confirm');
    } catch {
      this.gpsError.set('Nie udało się ustalić położenia. Sprawdź, czy lokalizacja jest włączona, albo wybierz miejscowość ręcznie.');
    } finally {
      this.locating.set(false);
    }
  }

  close(): void {
    void this.modalCtrl.dismiss(null, 'cancel');
  }

  ngOnDestroy(): void {
    this.searchSeq++;
  }
}
