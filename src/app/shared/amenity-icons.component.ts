import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { IonIcon } from '@ionic/angular';
import { AMENITY_ICONS, AMENITY_LABELS, AmenityKey, Tri } from '../core/domain/models';

const SHOWN: AmenityKey[] = ['elevator', 'ramp', 'carPark', 'toilet'];

/** Small icons of available amenities ("Tak" only) with accessible labels. */
@Component({
  selector: 'k-amenity-icons',
  imports: [IonIcon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (available().length) {
      <ul class="icons" [attr.aria-label]="'Udogodnienia: ' + labels()">
        @for (a of available(); track a) {
          <li [title]="label(a)">
            <ion-icon [name]="icon(a)" aria-hidden="true"></ion-icon>
          </li>
        }
      </ul>
    }
  `,
  styles: `
    .icons { display: flex; gap: 6px; list-style: none; margin: 0; padding: 0; }
    li {
      display: inline-flex; align-items: center; justify-content: center;
      width: 28px; height: 28px; border-radius: 8px;
      background: var(--k-surface-2); color: var(--ion-color-primary);
      font-size: 16px;
    }
  `,
})
export class AmenityIconsComponent {
  readonly amenities = input.required<Record<AmenityKey, Tri>>();
  readonly available = computed(() => SHOWN.filter((k) => this.amenities()[k] === true));
  readonly labels = computed(() => this.available().map((a) => AMENITY_LABELS[a].toLowerCase()).join(', '));
  label = (a: AmenityKey) => AMENITY_LABELS[a];
  icon = (a: AmenityKey) => AMENITY_ICONS[a];
}
