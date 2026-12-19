import { Component, computed, inject } from '@angular/core';
import { IonBadge, IonIcon, IonLabel, IonTabBar, IonTabButton, IonTabs } from '@ionic/angular';
import { WatchesRepository } from '../../core/data/watches.repository';
import { FavoritesRepository } from '../../core/data/favorites.repository';

@Component({
  selector: 'k-tabs',
  imports: [IonTabs, IonTabBar, IonTabButton, IonIcon, IonLabel, IonBadge],
  template: `
    <ion-tabs>
      <ion-tab-bar slot="bottom">
        <ion-tab-button tab="search">
          <ion-icon name="search-outline" aria-hidden="true" />
          <ion-label>Szukaj</ion-label>
        </ion-tab-button>
        <ion-tab-button tab="watches">
          <ion-icon name="notifications-outline" aria-hidden="true" />
          <ion-label>Obserwowane</ion-label>
          @if (watchCount()) {
            <ion-badge color="primary" [attr.aria-label]="watchCount() + ' obserwowanych'">{{ watchCount() }}</ion-badge>
          }
        </ion-tab-button>
        <ion-tab-button tab="favorites">
          <ion-icon name="star-outline" aria-hidden="true" />
          <ion-label>Ulubione</ion-label>
          @if (favCount()) {
            <ion-badge color="primary" [attr.aria-label]="favCount() + ' ulubionych'">{{ favCount() }}</ion-badge>
          }
        </ion-tab-button>
      </ion-tab-bar>
    </ion-tabs>
  `,
  styles: `
    ion-tab-bar { height: 64px; border-top: 1px solid var(--k-border); }
    ion-label { font-weight: 600; font-size: 0.78rem; }
  `,
})
export class TabsPage {
  private readonly watches = inject(WatchesRepository);
  private readonly favorites = inject(FavoritesRepository);
  readonly watchCount = computed(() => this.watches.searches().length + this.watches.places().length);
  readonly favCount = computed(() => this.favorites.favorites().length);
}
