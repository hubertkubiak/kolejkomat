import { Component, effect, inject } from '@angular/core';
import { Router } from '@angular/router';
import { App as CapApp } from '@capacitor/app';
import { IonApp, IonRouterOutlet } from '@ionic/angular';
import { AppointmentsRepository } from './core/data/appointments.repository';
import { BenefitsRepository } from './core/data/benefits.repository';
import { FavoritesRepository } from './core/data/favorites.repository';
import { RecentSearchesRepository } from './core/data/recent-searches.repository';
import { SettingsService } from './core/data/settings.service';
import { WatchesRepository } from './core/data/watches.repository';
import { NotificationsService } from './core/notifications/notifications.service';
import { WatchCheckerService } from './core/notifications/watch-checker.service';
import { WidgetService } from './core/platform/widget.service';
import { ReviewService } from './core/platform/review.service';
import { BackgroundHealthService } from './core/notifications/background-health.service';
import { installIonicA11yPl } from './core/platform/ionic-a11y-pl';
import { CoachMarkComponent } from './shared/coach-mark.component';
import { registerIcons } from './icons';

registerIcons();
installIonicA11yPl();

@Component({
  selector: 'app-root',
  imports: [IonApp, IonRouterOutlet, CoachMarkComponent],
  template: `
    <ion-app>
      <ion-router-outlet />
      <k-coach-mark />
    </ion-app>
  `,
})
export class App {
  private readonly settings = inject(SettingsService);
  private readonly benefits = inject(BenefitsRepository);
  private readonly favorites = inject(FavoritesRepository);
  private readonly recent = inject(RecentSearchesRepository);
  private readonly watches = inject(WatchesRepository);
  private readonly appointments = inject(AppointmentsRepository);
  private readonly notifications = inject(NotificationsService);
  private readonly checker = inject(WatchCheckerService);
  private readonly widget = inject(WidgetService);
  private readonly review = inject(ReviewService);
  private readonly health = inject(BackgroundHealthService);
  private readonly router = inject(Router);
  private readonly media = window.matchMedia?.('(prefers-color-scheme: dark)');

  constructor() {
    // Theme and "większy tekst"
    effect(() => {
      const { theme, largeText } = this.settings.settings();
      const dark = theme === 'dark' || (theme === 'system' && !!this.media?.matches);
      document.documentElement.classList.toggle('ion-palette-dark', dark);
      document.documentElement.classList.toggle('large-text', largeText);
    });
    this.media?.addEventListener('change', () => {
      if (this.settings.settings().theme === 'system') {
        document.documentElement.classList.toggle('ion-palette-dark', this.media.matches);
      }
    });
    // Keep the home-screen widget in sync with the watched searches.
    effect(() => {
      this.watches.searches();
      void this.widget.publish();
    });
    void this.init();
  }

  private async init(): Promise<void> {
    await this.settings.load();
    await Promise.all([this.favorites.load(), this.recent.load(), this.watches.load(), this.appointments.load()]);
    void this.benefits.init();
    void this.notifications.init();
    void this.review.init();
    // Check watched searches/places on every start and when returning to the app.
    void this.checker.checkIfDue();
    // Deep links from the widget: kolejkomat://open/<route>
    void CapApp.addListener('appUrlOpen', ({ url }) => {
      const m = url.match(/^kolejkomat:\/\/open(\/.*)?$/);
      if (m) void this.router.navigateByUrl(m[1] || '/tabs/watches');
    }).catch(() => undefined);
    void CapApp.addListener('appStateChange', ({ isActive }) => {
      if (!isActive) return;
      void this.checker.checkIfDue();
      // back from system settings (battery, notifications): show the new state
      void this.health.refresh();
    }).catch(() => undefined);
  }
}
