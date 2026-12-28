import { Component, computed, inject } from '@angular/core';
import { IonBackButton, IonButton, IonButtons, IonContent, IonHeader, IonIcon, IonTitle, IonToolbar } from '@ionic/angular';
import { CerEntry, CerRepository, sinceLabel } from '../../core/data/cer';
import { ActionsService } from '../../core/platform/actions.service';

/** "Zapisy przez e-Rejestrację": what CeR is, which services, and how to book step by step. */
@Component({
  selector: 'k-cer-guide',
  imports: [IonHeader, IonToolbar, IonTitle, IonButtons, IonBackButton, IonContent, IonButton, IonIcon],
  template: `
    <ion-header>
      <ion-toolbar>
        <ion-buttons slot="start"><ion-back-button defaultHref="/tabs/search" aria-label="Wstecz" /></ion-buttons>
        <ion-title>e-Rejestracja</ion-title>
      </ion-toolbar>
    </ion-header>
    <ion-content class="ion-padding">
      <div class="page-narrow">
        <h1 class="lead">Do niektórych lekarzy zapiszesz się sam, bez dzwonienia</h1>
        <p>
          NFZ przenosi zapisy do <strong>Centralnej e-Rejestracji</strong>. Na pierwszą wizytę umówisz się w aplikacji
          <strong>mojeIKP</strong> albo na stronie <strong>pacjent.gov.pl</strong> – i od razu zobaczysz wolne terminy w różnych placówkach.
        </p>

        <div class="actions">
          <ion-button expand="block" (click)="actions.open(cer.data().mojeIkpStoreUrl)" data-cy="cer-mojeikp">
            <ion-icon slot="start" name="phone-portrait-outline" aria-hidden="true" />
            Aplikacja mojeIKP
          </ion-button>
          <ion-button expand="block" fill="outline" (click)="actions.open(cer.data().ikpUrl)">
            <ion-icon slot="start" name="globe-outline" aria-hidden="true" />
            pacjent.gov.pl
          </ion-button>
        </div>

        <section class="k-card block">
          <h2><ion-icon name="list-outline" aria-hidden="true" /> Jak się zapisać</h2>
          <ol>
            <li>Do specjalisty potrzebujesz <strong>e-skierowania</strong>. Mammografia i cytologia w programach profilaktyki go nie wymagają.</li>
            <li>Otwórz mojeIKP albo pacjent.gov.pl i zaloguj się – Profilem Zaufanym, e-dowodem albo przez bank.</li>
            <li>Wybierz zapis na wizytę, potem świadczenie, miejscowość i jeden z wolnych terminów.</li>
            <li>Gdy nie ma pasującego terminu, możesz zapisać się do <strong>poczekalni</strong> – system sam poszuka dla Ciebie terminu.</li>
            <li>Nie korzystasz z internetu? Nadal zapiszesz się telefonicznie albo osobiście w przychodni.</li>
          </ol>
          <p class="muted small">Przez internet umówisz pierwszą wizytę. Kolejne wizyty ustalisz w przychodni.</p>
        </section>

        <section class="k-card block">
          <h2><ion-icon name="medkit-outline" aria-hidden="true" /> Co obejmuje e-Rejestracja</h2>
          @for (g of groups(); track g.since) {
            <h3>Od {{ g.label }}</h3>
            <ul>
              @for (e of g.entries; track e.key) {
                <li>
                  {{ e.label }}
                  @if (e.cerOnly) {
                    <span class="muted small"> – terminów nie ma już w „Terminach leczenia” NFZ</span>
                  }
                </li>
              }
            </ul>
          }
          <p class="muted small">
            Przy usługach dodanych od 1.08.2026 przychodnie przechodzą na e-Rejestrację stopniowo (do 31.01.2027). W Kolejkomacie placówki, które
            już zapisują przez e-Rejestrację, mają znaczek „e-Rejestracja”.
          </p>
        </section>

        <p class="muted small" data-cy="cer-source">
          Na podstawie informacji Ministerstwa Zdrowia, GIS i pacjent.gov.pl@if (verified(); as v) {, stan na {{ v }}}. Zasady mogą się zmieniać – w razie
          wątpliwości zadzwoń na infolinię NFZ 800 190 590.
        </p>
      </div>
    </ion-content>
  `,
  styles: `
    .lead {
      font-size: 1.35rem;
      font-weight: 800;
      line-height: 1.25;
      color: var(--ion-color-primary);
      margin: 4px 0 10px;
    }
    .actions {
      display: grid;
      gap: 8px;
      margin: 14px 0 16px;
    }
    .block {
      padding: 16px 18px;
      margin-bottom: 14px;
    }
    h2 {
      display: flex;
      gap: 8px;
      align-items: center;
      font-size: 1.1rem;
      font-weight: 800;
      margin: 0 0 8px;
      color: var(--ion-color-primary);
    }
    h3 {
      font-size: 1rem;
      font-weight: 700;
      margin: 10px 0 4px;
    }
    p,
    li {
      line-height: 1.5;
    }
    ol,
    ul {
      padding-left: 22px;
      margin: 6px 0 10px;
    }
    li {
      margin-bottom: 6px;
    }
    .small {
      font-size: 0.85rem;
    }
  `,
})
export class CerGuidePage {
  readonly cer = inject(CerRepository);
  readonly actions = inject(ActionsService);

  /** entries by start date, oldest first */
  readonly groups = computed(() => {
    const map = new Map<string, CerEntry[]>();
    for (const e of this.cer.data().entries) map.set(e.since, [...(map.get(e.since) ?? []), e]);
    return [...map.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([since, entries]) => ({ since, label: sinceLabel(since), entries }));
  });
  readonly verified = computed(() => {
    const v = this.cer.data().verifiedAt;
    return v ? sinceLabel(v) : null;
  });

  constructor() {
    void this.cer.load();
  }
}
