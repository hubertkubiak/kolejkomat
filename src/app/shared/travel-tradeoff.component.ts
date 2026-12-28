import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { IonIcon } from '@ionic/angular';
import { Tradeoff, TradeoffOption, TradeoffRole, daysLabel } from '../core/data/travel';
import { displayName } from '../core/domain/mappers';
import { QueueResult } from '../core/domain/models';
import { formatDistance } from '../core/util/format';

const ROLE_LABELS: Record<Exclude<TradeoffRole, 'home'>, string> = {
  middle: 'Bliżej i też szybciej',
  fastest: 'Najszybciej w innym mieście',
};

/** "Czy warto dojechać?": nearest vs fastest place, with how much earlier the trip gets you in. */
@Component({
  selector: 'k-travel-tradeoff',
  imports: [IonIcon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="travel k-card" aria-labelledby="travel-title" data-cy="travel-tradeoff">
      <h2 id="travel-title"><ion-icon name="car-outline" aria-hidden="true" /> Czy warto dojechać?</h2>
      <p class="summary">{{ tradeoff().summary }}</p>
      <ul>
        @for (o of tradeoff().options; track o.item.id) {
          <li>
            <button type="button" (click)="open.emit(o.item)" [attr.aria-label]="ariaLabel(o)">
              <span class="role" [class.best]="o.role !== 'home'">{{ roleLabel(o.role) }}</span>
              <span class="name">{{ name(o.item) }}</span>
              <span class="meta">
                {{ o.town }} · {{ distance(o.item) }} · <strong>{{ o.item.wait.label }}</strong>
                @if (o.role !== 'home') {
                  <span class="gain">· {{ gain(o) }}</span>
                }
              </span>
            </button>
          </li>
        }
      </ul>
      <p class="note">Odległość w linii prostej. Prognoza NFZ to nie zarezerwowany termin – zadzwoń, by go potwierdzić.</p>
    </section>
  `,
  styles: `
    .travel {
      padding: 14px 16px 10px;
      margin: 0 0 12px;
    }
    h2 {
      display: flex;
      gap: 8px;
      align-items: center;
      margin: 0 0 4px;
      font-size: 1.05rem;
      font-weight: 800;
      color: var(--ion-color-primary);
    }
    .summary {
      margin: 0 0 8px;
      font-weight: 600;
      line-height: 1.4;
    }
    ul {
      list-style: none;
      padding: 0;
      margin: 0;
    }
    li + li {
      border-top: 1px solid var(--k-border, rgba(0, 0, 0, 0.08));
    }
    button {
      all: unset;
      box-sizing: border-box;
      cursor: pointer;
      display: grid;
      grid-template-columns: 1fr;
      width: 100%;
      padding: 8px 2px;
    }
    button:focus-visible {
      outline: 3px solid var(--ion-color-primary);
      outline-offset: 2px;
      border-radius: 8px;
    }
    .role {
      font-size: 0.75rem;
      font-weight: 800;
      text-transform: uppercase;
      letter-spacing: 0.04em;
      color: var(--k-muted);
    }
    .role.best {
      color: var(--k-wait-short);
    }
    .name {
      font-weight: 700;
    }
    .meta {
      font-size: 0.9rem;
      color: var(--k-muted);
    }
    .meta strong {
      color: var(--ion-text-color);
    }
    .gain {
      color: var(--k-wait-short);
      font-weight: 700;
    }
    .note {
      margin: 6px 0 0;
      font-size: 0.75rem;
      color: var(--k-muted);
    }
  `,
})
export class TravelTradeoffComponent {
  readonly tradeoff = input.required<Tradeoff>();
  readonly open = output<QueueResult>();

  roleLabel(r: TradeoffRole): string {
    return r === 'home' ? this.tradeoff().homeLabel : ROLE_LABELS[r];
  }

  name(i: QueueResult): string {
    return displayName(i);
  }

  distance(i: QueueResult): string {
    return formatDistance(i.distanceKm);
  }

  gain(o: TradeoffOption): string {
    return `${o.extraKm} km dalej, ${daysLabel(o.savedDays)} szybciej`;
  }

  ariaLabel(o: TradeoffOption): string {
    const base = `${this.roleLabel(o.role)}: ${this.name(o.item)}, ${o.town}, ${this.distance(o.item)}, ${o.item.wait.label}`;
    return o.role === 'home' ? base : `${base}, ${this.gain(o)}`;
  }
}
