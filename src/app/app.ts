import { Component, effect, inject } from '@angular/core';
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
import { registerIcons } from './icons';

registerIcons();

@Component({
  selector: 'app-root',
  imports: [IonApp, IonRouterOutlet],
  template: `
    <ion-app>
      <ion-router-outlet />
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
    void this.init();
  }

  private async init(): Promise<void> {
    await this.settings.load();
    await Promise.all([this.favorites.load(), this.recent.load(), this.watches.load(), this.appointments.load()]);
    void this.benefits.init();
    void this.notifications.init();
    // Check watched searches/places on every start and when returning to the app.
    void this.checker.checkIfDue();
    void CapApp.addListener('appStateChange', ({ isActive }) => {
      if (isActive) void this.checker.checkIfDue();
    }).catch(() => undefined);
  }
}
