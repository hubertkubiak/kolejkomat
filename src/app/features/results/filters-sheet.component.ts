import { Component, inject, signal, OnInit } from '@angular/core';
import { IonButton, IonCheckbox, IonContent, IonItem, IonLabel, IonList, IonRange, IonToggle, ModalController } from '@ionic/angular';
import { AMENITY_LABELS, AmenityKey, ResultFilters } from '../../core/domain/models';
import { EMPTY_FILTERS } from '../../core/data/search.store';

const MAX_DAYS_STEPS = [7, 14, 30, 60, 90, 180, 365, null] as const;

/** Bottom sheet with result filters. */
@Component({
  selector: 'k-filters-sheet',
  imports: [IonContent, IonList, IonItem, IonRange, IonToggle, IonCheckbox, IonButton],
  template: `
    <ion-content class="ion-padding">
      <h2 class="title">Filtry</h2>

      <p class="section-title" id="maxdays-label">Maksymalny czas oczekiwania</p>
      <div class="range-value tabular" aria-live="polite">{{ maxDaysLabel() }}</div>
      <ion-range
        aria-labelledby="maxdays-label"
        [min]="0"
        [max]="steps.length - 1"
        [step]="1"
        [snaps]="true"
        [ticks]="true"
        [value]="stepIndex()"
        (ionInput)="setStep($any($event).detail.value)"
      />

      <p class="section-title">Udogodnienia</p>
      <ion-list lines="none">
        @for (a of amenityKeys; track a) {
          <ion-item>
            <ion-checkbox [checked]="draft().amenities.includes(a)" (ionChange)="toggleAmenity(a, $any($event).detail.checked)" justify="space-between">
              {{ labels[a] }}
            </ion-checkbox>
          </ion-item>
        }
      </ion-list>

      <ion-list lines="none">
        <ion-item>
          <ion-toggle [checked]="draft().phoneOnly" (ionChange)="setPhoneOnly($any($event).detail.checked)" justify="space-between">
            Tylko z numerem telefonu
          </ion-toggle>
        </ion-item>
      </ion-list>

      <div class="buttons">
        <ion-button fill="outline" (click)="reset()">Wyczyść</ion-button>
        <ion-button (click)="apply()">Pokaż wyniki</ion-button>
      </div>
      <p class="hint">Puste pole udogodnień w danych NFZ oznacza „brak informacji”, więc filtr pokazuje tylko placówki, które potwierdziły udogodnienie.</p>
    </ion-content>
  `,
  styles: `
    .title { margin: 8px 0 4px; font-weight: 800; }
    .range-value { font-size: 1.4rem; font-weight: 700; color: var(--ion-color-primary); margin: 0 4px; }
    .buttons { display: flex; gap: 10px; margin-top: 16px; ion-button { flex: 1; } }
    .hint { font-size: 0.8rem; color: var(--k-muted); }
  `,
})
export class FiltersSheetComponent implements OnInit {
  private readonly modalCtrl = inject(ModalController);
  /** Set through ModalController componentProps. */
  filters: ResultFilters = EMPTY_FILTERS;
  readonly draft = signal<ResultFilters>(EMPTY_FILTERS);

  readonly steps = MAX_DAYS_STEPS;
  readonly labels = AMENITY_LABELS;
  readonly amenityKeys: AmenityKey[] = ['elevator', 'ramp', 'carPark', 'toilet'];

  ngOnInit(): void {
    this.draft.set({ ...this.filters, amenities: [...this.filters.amenities] });
  }

  stepIndex(): number {
    const i = MAX_DAYS_STEPS.indexOf(this.draft().maxDays as (typeof MAX_DAYS_STEPS)[number]);
    return i === -1 ? MAX_DAYS_STEPS.length - 1 : i;
  }

  maxDaysLabel(): string {
    const d = this.draft().maxDays;
    return d === null ? 'bez limitu' : `do ${d} dni`;
  }

  setStep(i: number): void {
    this.draft.update((f) => ({ ...f, maxDays: MAX_DAYS_STEPS[i] ?? null }));
  }

  toggleAmenity(a: AmenityKey, on: boolean): void {
    this.draft.update((f) => ({ ...f, amenities: on ? [...new Set([...f.amenities, a])] : f.amenities.filter((x) => x !== a) }));
  }

  setPhoneOnly(on: boolean): void {
    this.draft.update((f) => ({ ...f, phoneOnly: on }));
  }

  reset(): void {
    this.draft.set(EMPTY_FILTERS);
  }

  apply(): void {
    void this.modalCtrl.dismiss(this.draft(), 'apply');
  }
}
