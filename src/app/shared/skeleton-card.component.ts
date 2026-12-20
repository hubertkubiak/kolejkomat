import { ChangeDetectionStrategy, Component } from '@angular/core';
import { IonSkeletonText } from '@ionic/angular';
import { prefersReducedMotion } from '../core/platform/motion';

/** Loading placeholder shaped like a result card (no spinners). */
@Component({
  selector: 'k-skeleton-card',
  imports: [IonSkeletonText],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="card k-card" aria-hidden="true">
      <div class="row">
        <ion-skeleton-text [animated]="animated" class="badge" />
        <div class="lines">
          <ion-skeleton-text [animated]="animated" style="width: 85%; height: 18px" />
          <ion-skeleton-text [animated]="animated" style="width: 60%" />
          <ion-skeleton-text [animated]="animated" style="width: 40%" />
        </div>
      </div>
      <div class="row actions">
        <ion-skeleton-text [animated]="animated" class="btn" />
        <ion-skeleton-text [animated]="animated" class="btn" />
      </div>
    </div>
  `,
  styles: `
    .card { padding: 14px; margin-bottom: 12px; }
    .row { display: flex; gap: 14px; }
    .badge { width: 84px; height: 84px; border-radius: 14px; margin: 0; }
    .lines { flex: 1; display: flex; flex-direction: column; gap: 6px; padding-top: 4px; }
    .actions { margin-top: 12px; gap: 8px; }
    .btn { flex: 1; height: 44px; border-radius: 12px; margin: 0; }
  `,
})
export class SkeletonCardComponent {
  protected readonly animated = !prefersReducedMotion();
}
