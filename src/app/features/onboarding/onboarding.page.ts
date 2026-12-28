import { Component, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { IonButton, IonContent, IonFooter, IonIcon, IonToolbar, ModalController } from '@ionic/angular';
import { SettingsService } from '../../core/data/settings.service';
import { radiusLabel } from '../../core/data/results';
import { LocationPickerComponent, LocationPickerResult } from '../../shared/location-picker.component';

/** Max 3 screens, skippable. */
@Component({
  selector: 'k-onboarding',
  imports: [IonContent, IonButton, IonIcon, IonFooter, IonToolbar],
  template: `
    <ion-content class="ion-padding" [fullscreen]="true">
      <div class="top">
        <span class="dots" aria-hidden="true">
          @for (s of [0, 1, 2]; track s) {
            <span class="dot" [class.on]="s === step()"></span>
          }
        </span>
        <span class="visually-hidden" aria-live="polite">Krok {{ step() + 1 }} z 3</span>
        @if (step() < 2) {
          <ion-button fill="clear" (click)="finish()" data-cy="onboarding-skip">Pomiń</ion-button>
        }
      </div>

      <div class="slide">
        @switch (step()) {
          @case (0) {
            <svg viewBox="0 0 200 160" class="art" aria-hidden="true">
              <rect x="30" y="30" width="140" height="100" rx="18" class="bg" />
              <rect x="48" y="52" width="46" height="56" rx="10" class="good" />
              <text x="71" y="86" text-anchor="middle" class="num">11</text>
              <rect x="104" y="56" width="50" height="9" rx="4.5" class="fg" />
              <rect x="104" y="74" width="38" height="9" rx="4.5" class="fg soft" />
              <rect x="104" y="92" width="44" height="9" rx="4.5" class="fg soft" />
            </svg>
            <h1>Sprawdź, gdzie najszybciej dostaniesz się do specjalisty na NFZ</h1>
            <p>Wpisz zwykłymi słowami, czego szukasz – „okulista”, „rezonans kolana”, „lekarz od serca” – a pokażemy placówki od najkrótszego czasu oczekiwania.</p>
          }
          @case (1) {
            <svg viewBox="0 0 200 160" class="art" aria-hidden="true">
              <circle cx="100" cy="80" r="56" class="bg" />
              <path d="M100 42l34 14v24c0 22-15 36-34 42-19-6-34-20-34-42V56z" class="fg" />
              <path d="M86 82l10 10 20-22" class="check" />
            </svg>
            <h1>Dane z publicznych prognoz NFZ</h1>
            <p>Pokazujemy <strong>prognozowany</strong> czas oczekiwania publikowany przez NFZ. To nie jest rezerwacja wizyty – termin umówisz, dzwoniąc do rejestracji, co zrobisz jednym dotknięciem.</p>
            <p class="muted">Bez reklam, kont i śledzenia. Wszystko zostaje na Twoim telefonie.</p>
          }
          @case (2) {
            <svg viewBox="0 0 200 160" class="art" aria-hidden="true">
              <circle cx="100" cy="80" r="56" class="bg" />
              <circle cx="100" cy="80" r="34" class="ring" />
              <path d="M100 50c-12 0-21 9-21 21 0 16 21 37 21 37s21-21 21-37c0-12-9-21-21-21z" class="accent" />
              <circle cx="100" cy="71" r="7" class="hole" />
            </svg>
            <h1>Twoja okolica</h1>
            <p>Dzięki temu pokażemy odległości i placówki w wybranym promieniu. Lokalizacja nie opuszcza telefonu.</p>
            @if (chosen()) {
              <div class="chosen k-card" role="status">
                <ion-icon name="checkmark-circle-outline" color="success" aria-hidden="true" />
                <span>{{ chosen() }}</span>
              </div>
            }
            <ion-button expand="block" (click)="pickLocation()" data-cy="onboarding-location">
              <ion-icon slot="start" name="locate-outline" aria-hidden="true" />
              {{ chosen() ? 'Zmień okolicę' : 'Użyj mojej lokalizacji lub wybierz miejscowość' }}
            </ion-button>
          }
        }
      </div>
    </ion-content>
    <ion-footer class="ion-no-border">
      <ion-toolbar class="footer">
        <div class="nav">
          @if (step() > 0) {
            <ion-button fill="outline" (click)="step.set(step() - 1)">Wstecz</ion-button>
          }
          @if (step() < 2) {
            <ion-button (click)="step.set(step() + 1)" data-cy="onboarding-next">Dalej</ion-button>
          } @else {
            <ion-button color="tertiary" (click)="finish()" data-cy="onboarding-finish">{{ chosen() ? 'Zaczynamy' : 'Pomiń i zacznij' }}</ion-button>
          }
        </div>
      </ion-toolbar>
    </ion-footer>
  `,
  styles: `
    .top { display: flex; justify-content: space-between; align-items: center; min-height: 48px; max-width: 560px; margin: 0 auto; }
    .dots { display: flex; gap: 6px; }
    .dot { width: 8px; height: 8px; border-radius: 4px; background: var(--k-border); transition: width 0.2s; }
    .dot.on { width: 24px; background: var(--ion-color-primary); }
    .slide { max-width: 560px; margin: 0 auto; padding: 8px 4px; text-align: center; }
    .art { width: 220px; max-width: 70%; margin: 12px auto 8px; display: block; }
    h1 { font-size: 1.55rem; font-weight: 800; line-height: 1.25; letter-spacing: -0.02em; color: var(--ion-color-primary); }
    p { font-size: 1.02rem; line-height: 1.5; }
    .bg { fill: rgba(var(--ion-color-primary-rgb), 0.12); }
    .fg { fill: var(--ion-color-primary); }
    .soft { opacity: 0.45; }
    .good { fill: var(--k-wait-short); }
    .num { fill: #fff; font: 800 26px var(--ion-font-family); }
    .check { fill: none; stroke: #fff; stroke-width: 8; stroke-linecap: round; stroke-linejoin: round; }
    .ring { fill: none; stroke: rgba(var(--ion-color-primary-rgb), 0.35); stroke-width: 6; }
    .accent { fill: var(--ion-color-tertiary); }
    .hole { fill: #fff; }
    .chosen { display: flex; gap: 8px; align-items: center; justify-content: center; padding: 12px; margin: 12px 0; font-weight: 600; }
    .footer { padding: 8px 16px calc(8px + var(--ion-safe-area-bottom, 0px)); }
    .nav { display: flex; gap: 10px; max-width: 560px; margin: 0 auto; ion-button { flex: 1; min-height: 52px; } }
  `,
})
export class OnboardingPage {
  private readonly router = inject(Router);
  private readonly modal = inject(ModalController);
  private readonly settings = inject(SettingsService);
  readonly step = signal(0);
  readonly chosen = signal<string | null>(null);

  async pickLocation(): Promise<void> {
    const m = await this.modal.create({ component: LocationPickerComponent, componentProps: { initialRadius: this.settings.radius(), initialLocation: this.settings.location() } });
    await m.present();
    const { data, role } = await m.onWillDismiss<LocationPickerResult>();
    if (role !== 'confirm' || !data) return;
    await this.settings.update({ location: data.location, radius: data.radius });
    this.chosen.set(`${data.location.name} · ${radiusLabel(data.radius)}`);
  }

  async finish(): Promise<void> {
    await this.settings.update({ onboardingDone: true });
    await this.router.navigate(['/tabs/search'], { replaceUrl: true });
  }
}
