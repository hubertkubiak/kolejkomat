import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core';
import { IonButton, IonIcon } from '@ionic/angular';
import { displayName } from '../core/domain/mappers';
import { QueueResult } from '../core/domain/models';
import { ActionsService } from '../core/platform/actions.service';
import { formatDate, formatDistance } from '../core/util/format';
import { ageLabel, dataAgeDays, STALE_AFTER_DAYS } from '../core/util/freshness';
import { AmenityIconsComponent } from './amenity-icons.component';
import { WaitBadgeComponent } from './wait-badge.component';

/**
 * Result card. Hierarchy: number of days → facility name → the rest.
 * Wraps freely (no truncation) so it survives 200% system font scale.
 */
@Component({
  selector: 'k-place-card',
  imports: [IonButton, IonIcon, WaitBadgeComponent, AmenityIconsComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <article class="card k-card" [attr.aria-label]="ariaLabel()">
      <button class="main" type="button" (click)="open.emit(item())">
        <k-wait-badge [wait]="item().wait" />
        <div class="info">
          <h3 class="name">{{ name() }}</h3>
          @if (showBenefit()) {
            <p class="benefit">{{ item().benefitLabel }}</p>
          }
          <p class="addr">
            {{ item().addressLabel }}
            <span class="dist" [class.unknown]="item().distanceKm === null && hasCenter()">
              @if (hasCenter()) {
                · {{ distance() }}
              }
            </span>
          </p>
          <div class="meta">
            @if (noReferral()) {
              <span class="tag ok">bez skierowania</span>
            }
            @if (item().case === 2) {
              <span class="tag urgent">pilne</span>
            }
            @if (item().inCer) {
              <span class="tag cer">e-Rejestracja</span>
            }
            <k-amenity-icons [amenities]="item().amenities" />
          </div>
          @if (staleAge(); as age) {
            <p class="asof stale">
              <ion-icon name="warning-outline" aria-hidden="true" />
              dane sprzed {{ age }} – potwierdź telefonicznie
            </p>
          } @else if (item().situationDate) {
            <p class="asof">prognoza NFZ z {{ asOf() }}</p>
          }
        </div>
      </button>
      <div class="actions">
        @if (item().primaryPhone; as phone) {
          <ion-button color="tertiary" (click)="call($event)" [attr.aria-label]="'Zadzwoń: ' + phone.display">
            <ion-icon slot="start" name="call-outline" aria-hidden="true"></ion-icon>
            Zadzwoń
          </ion-button>
        } @else {
          <span class="nophone">brak telefonu w danych NFZ</span>
        }
        <ion-button fill="outline" (click)="route($event)" aria-label="Wyznacz trasę">
          <ion-icon slot="start" name="navigate-outline" aria-hidden="true"></ion-icon>
          Trasa
        </ion-button>
      </div>
    </article>
  `,
  styles: `
    :host { display: block; }
    .card { padding: 14px; margin-bottom: 12px; }
    .main {
      all: unset; box-sizing: border-box; cursor: pointer; width: 100%;
      display: flex; gap: 14px; align-items: flex-start;
      border-radius: 12px;
      &:focus-visible { outline: 3px solid var(--ion-color-primary); outline-offset: 4px; }
    }
    k-wait-badge { flex: 0 0 auto; }
    .info { flex: 1 1 auto; min-width: 0; }
    .name { margin: 2px 0 4px; font-size: 1.05rem; font-weight: 700; line-height: 1.3; overflow-wrap: anywhere; }
    .benefit { margin: 0 0 4px; font-size: 0.85rem; color: var(--ion-color-primary); font-weight: 600; }
    .addr { margin: 0; font-size: 0.92rem; color: var(--k-muted); line-height: 1.35; overflow-wrap: anywhere; }
    .dist { white-space: nowrap; font-weight: 600; color: var(--ion-text-color); &.unknown { font-weight: 400; font-style: italic; color: var(--k-muted); } }
    .meta { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; margin-top: 8px; }
    .tag { font-size: 0.75rem; font-weight: 700; padding: 4px 8px; border-radius: 999px; }
    .tag.ok { background: var(--k-wait-short-bg); color: var(--k-wait-short); }
    .tag.urgent { background: var(--k-wait-very-long-bg); color: var(--k-wait-very-long); }
    .tag.cer { background: color-mix(in srgb, var(--ion-color-primary) 14%, transparent); color: var(--ion-color-primary); }
    .asof { margin: 8px 0 0; font-size: 0.75rem; color: var(--k-muted); }
    .asof.stale {
      display: inline-flex; align-items: center; gap: 6px; padding: 4px 8px; border-radius: 8px;
      background: var(--k-wait-medium-bg); color: var(--ion-text-color); font-weight: 600; font-size: 0.8rem;
      ion-icon { flex: 0 0 auto; font-size: 1rem; }
    }
    .actions { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 12px; align-items: center; }
    .actions ion-button { flex: 1 1 140px; margin: 0; --border-radius: 12px; font-weight: 700; }
    .nophone { flex: 1 1 140px; font-size: 0.85rem; color: var(--k-muted); }
  `,
})
export class PlaceCardComponent {
  private readonly actions = inject(ActionsService);
  readonly item = input.required<QueueResult>();
  readonly hasCenter = input(false);
  readonly showBenefit = input(false);
  readonly noReferral = input(false);
  /** Title with the clinic or ward instead of the provider (lists of one facility). */
  readonly placeTitle = input(false);
  readonly open = output<QueueResult>();

  readonly name = computed(() => (this.placeTitle() && this.item().placeLabel) || displayName(this.item()));
  readonly distance = computed(() => formatDistance(this.item().distanceKm) + (this.item().approxLocation ? ' (ok.)' : ''));
  readonly asOf = computed(() => formatDate(this.item().situationDate, true));
  /** "47 dni" when the forecast is outdated (see freshness.ts), otherwise null. */
  readonly staleAge = computed(() => {
    const age = dataAgeDays(this.item().situationDate);
    return age !== null && age > STALE_AFTER_DAYS ? ageLabel(age) : null;
  });
  readonly ariaLabel = computed(() => {
    const i = this.item();
    const wait = i.wait.days !== null ? `około ${i.wait.label}` : i.wait.label;
    const stale = this.staleAge() ? `, uwaga: dane sprzed ${this.staleAge()}` : '';
    const cer = i.inCer ? ', zapisy przez e-Rejestrację' : '';
    return `${this.name()}, ${wait}${stale}${cer}, ${i.addressLabel}${this.hasCenter() ? ', ' + this.distance() : ''}`;
  });

  call(e: Event): void {
    e.stopPropagation();
    this.actions.call(this.item().primaryPhone?.href);
  }

  route(e: Event): void {
    e.stopPropagation();
    this.actions.navigate(this.item());
  }
}
