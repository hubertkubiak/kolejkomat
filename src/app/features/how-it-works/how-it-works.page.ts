import { Component, computed, inject } from '@angular/core';
import { Router } from '@angular/router';
import { IonBackButton, IonButton, IonButtons, IonContent, IonHeader, IonIcon, IonTitle, IonToolbar } from '@ionic/angular';
import { BenefitsRepository } from '../../core/data/benefits.repository';
import { sentenceCase } from '../../core/util/format';

@Component({
  selector: 'k-how-it-works',
  imports: [IonHeader, IonToolbar, IonTitle, IonButtons, IonBackButton, IonContent, IonIcon, IonButton],
  template: `
    <ion-header>
      <ion-toolbar>
        <ion-buttons slot="start"><ion-back-button defaultHref="/tabs/search" aria-label="Wstecz" /></ion-buttons>
        <ion-title>Jak to działa</ion-title>
      </ion-toolbar>
    </ion-header>
    <ion-content class="ion-padding">
      <div class="page-narrow">
        <section class="k-card block">
          <h2><ion-icon name="hourglass-outline" aria-hidden="true" /> Czym jest prognoza NFZ?</h2>
          <p>
            Placówki zgłaszają do NFZ swoje kolejki. Na tej podstawie NFZ publikuje <strong>prognozowany czas udzielenia świadczenia</strong>
            (np. „11 dni”) wraz z datą, na którą prognoza została policzona. To szacunek, a nie zarezerwowany termin – rzeczywisty termin
            podaje rejestracja.
          </p>
          <p>Dane są aktualizowane okresowo, dlatego przy każdej prognozie pokazujemy jej datę.</p>
        </section>

        <section class="k-card block">
          <h2><ion-icon name="flash-outline" aria-hidden="true" /> Przypadek pilny czy stabilny?</h2>
          <p>
            <strong>Pilny</strong> – gdy lekarz kierujący oznaczy skierowanie jako „pilne” (np. podejrzenie poważnej choroby). Taki pacjent
            ma pierwszeństwo i osobną, zwykle krótszą kolejkę.
          </p>
          <p><strong>Stabilny</strong> – wszystkie pozostałe przypadki. To domyślna opcja wyszukiwania.</p>
        </section>

        <section class="k-card block">
          <h2><ion-icon name="swap-vertical-outline" aria-hidden="true" /> Możesz wybrać dowolną placówkę</h2>
          <p>
            Ze skierowaniem możesz zapisać się do dowolnej placówki w Polsce, która ma umowę z NFZ – nie tylko w swoim mieście.
            Gdy znajdziesz szybszy termin, <strong>wypisz się z poprzedniej kolejki</strong>. To uczciwe wobec innych i skraca kolejkę dla wszystkich.
          </p>
          <p>Oryginał skierowania trzeba dostarczyć w ciągu 14 dni roboczych od zapisu (lub podać kod e-skierowania).</p>
        </section>

        <section class="k-card block">
          <h2><ion-icon name="checkmark-circle-outline" aria-hidden="true" /> Bez skierowania</h2>
          <p>Do tych specjalistów nie potrzebujesz skierowania (w aplikacji oznaczamy je znaczkiem „bez skierowania”):</p>
          <ul>
            @for (i of noReferral().items; track i.label) {
              <li>
                <strong>{{ i.label }}</strong>
                <span class="muted small"> – {{ officialNames(i.benefits) }}</span>
              </li>
            }
          </ul>
          @if (noReferral().groups.length) {
            <p>Bez skierowania do wszystkich specjalistów mogą też korzystać m.in.:</p>
            <ul>
              @for (g of noReferral().groups; track g) {
                <li>{{ g }}</li>
              }
            </ul>
          }
          <p>Bez skierowania przyjmuje też <strong>optometrysta</strong>, ale NFZ nie publikuje dla niego terminów w „Terminach leczenia”.</p>
          <p class="muted small" data-cy="no-referral-source">
            @if (verifiedLabel(); as v) {
              Lista sprawdzona {{ v }} na podstawie
            } @else {
              Źródło:
            }
            <a [href]="noReferral().source ?? defaultSource" target="_blank" rel="noopener">pacjent.gov.pl („Kto i kiedy nie potrzebuje skierowania”)</a>.
          </p>
          <p class="notice warning">
            <ion-icon name="alert-circle-outline" aria-hidden="true" />
            <span>Zasady mogą się zmieniać. Aktualną listę sprawdzisz na stronie pacjent.gov.pl lub pod numerem infolinii NFZ 800 190 590.</span>
          </p>
        </section>

        <section class="k-card block">
          <h2><ion-icon name="phone-portrait-outline" aria-hidden="true" /> e-Rejestracja</h2>
          <p>
            Do kardiologa, na mammografię i cytologię, a coraz częściej także do innych specjalistów, zapiszesz się sam przez
            <strong>Centralną e-Rejestrację</strong>: w aplikacji mojeIKP albo na pacjent.gov.pl.
          </p>
          <ion-button fill="outline" size="small" (click)="openCer()" data-cy="how-cer">Jak się zapisać przez e-Rejestrację</ion-button>
        </section>

        <section class="k-card block">
          <h2><ion-icon name="search-outline" aria-hidden="true" /> Jak szukamy?</h2>
          <p>
            Rozumiemy potoczne nazwy („lekarz od oczu”, „rezonans kolana”, „kardiologa”) i zamieniamy je na urzędowe nazwy świadczeń NFZ –
            czasem kilka naraz. Pod podpowiedzią zawsze widać nazwę używaną przez NFZ.
          </p>
          <p>
            Część placówek nie podaje w NFZ współrzędnych – ustalamy je z adresu. Dopóki to trwa, pokazujemy je na końcu listy z adnotacją
            „odległość nieznana”.
          </p>
        </section>
      </div>
    </ion-content>
  `,
  styles: `
    .block { padding: 16px 18px; margin-bottom: 14px; }
    h2 { display: flex; gap: 8px; align-items: center; font-size: 1.1rem; font-weight: 800; margin: 0 0 8px; color: var(--ion-color-primary); }
    p, li { line-height: 1.5; }
    ul { padding-left: 20px; margin: 6px 0 10px; }
    li { margin-bottom: 4px; }
    .small { font-size: 0.82rem; }
  `,
})
export class HowItWorksPage {
  private readonly benefits = inject(BenefitsRepository);
  private readonly router = inject(Router);

  openCer(): void {
    void this.router.navigate(['/cer']);
  }
  readonly noReferral = this.benefits.noReferral;
  readonly defaultSource = 'https://pacjent.gov.pl/kto-i-kiedy-nie-potrzebuje-skierowania';
  /** "28.12.2026" or null when the list has no check date */
  readonly verifiedLabel = computed(() => {
    const d = this.noReferral().verifiedAt;
    if (!d) return null;
    const [y, m, day] = d.split('-');
    return `${day}.${m}.${y}`;
  });

  constructor() {
    void this.benefits.init();
  }

  officialNames(names: string[]): string {
    return names.map(sentenceCase).join(', ');
  }
}
