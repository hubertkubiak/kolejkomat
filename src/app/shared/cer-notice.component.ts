import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { Router } from '@angular/router';
import { IonButton, IonIcon } from '@ionic/angular';
import { CerEntry, CerRepository } from '../core/data/cer';
import { ActionsService } from '../core/platform/actions.service';
import { plural } from '../core/util/format';

/**
 * "Zapisz się przez e-Rejestrację" card. For services NFZ no longer publishes it
 * says so plainly; otherwise it says that some places already book online.
 */
@Component({
  selector: 'k-cer-notice',
  imports: [IonButton, IonIcon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="cer k-card" role="note" data-cy="cer-notice" [attr.aria-label]="'e-Rejestracja: ' + entry().label">
      <div class="head">
        <ion-icon name="phone-portrait-outline" aria-hidden="true" />
        <strong>{{ title() }}</strong>
      </div>
      <p>{{ text() }}</p>
      <div class="buttons">
        <ion-button size="small" (click)="openGuide()" data-cy="cer-guide-link">Jak się zapisać</ion-button>
        <ion-button size="small" fill="outline" (click)="actions.open(cer.data().mojeIkpStoreUrl)">mojeIKP</ion-button>
      </div>
    </section>
  `,
  styles: `
    .cer {
      padding: 14px 16px;
      margin: 0 0 12px;
      border-left: 4px solid var(--ion-color-primary);
    }
    .head {
      display: flex;
      gap: 8px;
      align-items: center;
      color: var(--ion-color-primary);
      font-size: 1.02rem;
    }
    p {
      margin: 6px 0 8px;
      line-height: 1.45;
    }
    .buttons {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
    }
  `,
})
export class CerNoticeComponent {
  readonly entry = input.required<CerEntry>();
  /** how many of the shown places already book through CeR */
  readonly cerPlaces = input(0);
  readonly cer = inject(CerRepository);
  readonly actions = inject(ActionsService);
  private readonly router = inject(Router);

  readonly title = computed(() => (this.entry().cerOnly ? 'Zapisy tylko przez e-Rejestrację' : 'Możesz zapisać się przez e-Rejestrację'));
  readonly text = computed(() => {
    const e = this.entry();
    if (e.cerOnly) {
      return `${e.label}: NFZ nie publikuje już tych terminów w „Terminach leczenia”. Na pierwszą wizytę zapiszesz się sam w aplikacji mojeIKP albo na pacjent.gov.pl, a także telefonicznie lub w przychodni.`;
    }
    const n = this.cerPlaces();
    const few = plural(n, '', 'few', 'many') === 'few';
    const who =
      n === 1 ? 'Jedna z placówek poniżej już tak zapisuje' : `${n} ${plural(n, 'placówka', 'placówki', 'placówek')} poniżej już tak ${few ? 'zapisują' : 'zapisuje'}`;
    const some = n > 0 ? ` ${who} (znaczek „e-Rejestracja”).` : '';
    return `Na pierwszą wizytę możesz umówić się sam w mojeIKP albo na pacjent.gov.pl – przychodnie przechodzą na e-Rejestrację stopniowo.${some}`;
  });

  openGuide(): void {
    void this.router.navigate(['/cer']);
  }
}
