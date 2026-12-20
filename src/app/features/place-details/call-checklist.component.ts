import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { IonIcon } from '@ionic/angular';

/**
 * "Zanim zadzwonisz" — what to prepare and ask when calling the registration desk.
 * Rules checked against nfz.gov.pl and pacjent.gov.pl (2026-12): e-referral = code + PESEL,
 * the original paper referral within 14 working days, one queue per referral.
 */
@Component({
  selector: 'k-call-checklist',
  imports: [IonIcon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <details class="k-card" data-cy="call-checklist">
      <summary>
        <ion-icon name="clipboard-outline" aria-hidden="true" color="primary" />
        <span class="sum-text">
          <strong>Zanim zadzwonisz</strong>
          <span class="muted">co przygotować i o co zapytać</span>
        </span>
        <ion-icon class="chevron" name="chevron-forward-outline" aria-hidden="true" />
      </summary>

      <div class="body">
        <h3>Przygotuj</h3>
        <ul>
          @if (noReferral()) {
            <li>Do tego specjalisty <strong>nie potrzebujesz skierowania</strong>. Wystarczy PESEL.</li>
          } @else {
            <li><strong>E-skierowanie:</strong> 4-cyfrowy kod i PESEL. Kod jest na wydruku, w SMS-ie lub e-mailu albo w Internetowym Koncie Pacjenta.</li>
            <li><strong>Papierowe skierowanie:</strong> oryginał trzeba dostarczyć do placówki w ciągu 14 dni roboczych od zapisu. Inaczej placówka może skreślić Cię z kolejki.</li>
          }
          <li>Kalendarz pod ręką, żeby od razu ustalić datę.</li>
        </ul>

        <h3>Zapytaj</h3>
        <ul>
          <li>O <strong>najbliższy wolny termin</strong>. Prognoza NFZ to tylko szacunek.</li>
          <li>Czy zadzwonią, gdy <strong>zwolni się wcześniejszy termin</strong>, bo ktoś odwoła wizytę.</li>
          @if (urgent()) {
            <li>Powiedz, że skierowanie jest oznaczone jako <strong>pilne</strong>. Przypadki pilne mają osobną, krótszą kolejkę.</li>
          }
          <li>Czy zabrać wyniki wcześniejszych badań lub dokumentację.</li>
        </ul>

        <h3>Pamiętaj</h3>
        <ul>
          <li>Na to samo świadczenie czekasz w <strong>jednej kolejce</strong>. Gdy znajdziesz szybszy termin gdzie indziej, wypisz się z poprzedniej.</li>
          <li>Jeśli nie możesz przyjść, <strong>odwołaj wizytę</strong>. Zwolnisz termin komuś innemu.</li>
        </ul>
        <p class="source">Na podstawie informacji NFZ i pacjent.gov.pl. Przepisy mogą się zmienić – w razie wątpliwości zapytaj w rejestracji.</p>
      </div>
    </details>
  `,
  styles: `
    :host { display: block; margin-top: 12px; }
    details { padding: 0; overflow: hidden; }
    summary {
      list-style: none; cursor: pointer; display: flex; align-items: center; gap: 12px;
      padding: 14px 16px; min-height: 48px;
      &::-webkit-details-marker { display: none; }
      &:focus-visible { outline: 3px solid var(--ion-color-primary); outline-offset: -3px; border-radius: 12px; }
      > ion-icon:first-child { font-size: 1.5rem; flex: 0 0 auto; }
    }
    .sum-text { display: flex; flex-direction: column; flex: 1 1 auto; line-height: 1.3; }
    .muted { color: var(--k-muted); font-size: 0.88rem; }
    .chevron { flex: 0 0 auto; color: var(--k-muted); transition: transform 0.2s; }
    details[open] .chevron { transform: rotate(90deg); }
    .body { padding: 0 16px 14px; }
    h3 { margin: 10px 0 6px; font-size: 0.8rem; font-weight: 800; text-transform: uppercase; letter-spacing: 0.06em; color: var(--k-muted); }
    ul { margin: 0; padding-left: 20px; }
    li { margin: 0 0 6px; line-height: 1.45; }
    .source { margin: 10px 0 0; font-size: 0.78rem; color: var(--k-muted); }
  `,
})
export class CallChecklistComponent {
  readonly noReferral = input(false);
  readonly urgent = input(false);
}
