import { Component, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { IonButton, IonContent, IonHeader, IonIcon, IonRefresher, IonRefresherContent, IonTitle, IonToolbar, ToastController } from '@ionic/angular';
import { Favorite, FavoritesRepository } from '../../core/data/favorites.repository';
import { SearchService } from '../../core/data/search.service';
import { WatchesRepository, WatchLimitError } from '../../core/data/watches.repository';
import { displayName } from '../../core/domain/mappers';
import { BackgroundSyncService } from '../../core/notifications/background-sync.service';
import { ActionsService } from '../../core/platform/actions.service';
import { formatDate } from '../../core/util/format';
import { EmptyStateComponent } from '../../shared/empty-state.component';
import { WaitBadgeComponent } from '../../shared/wait-badge.component';

@Component({
  selector: 'k-favorites',
  imports: [IonHeader, IonToolbar, IonTitle, IonContent, IonButton, IonIcon, IonRefresher, IonRefresherContent, EmptyStateComponent, WaitBadgeComponent],
  template: `
    <ion-header class="ion-no-border">
      <ion-toolbar><ion-title>Ulubione</ion-title></ion-toolbar>
    </ion-header>
    <ion-content class="ion-padding">
      <ion-refresher slot="fixed" (ionRefresh)="refresh($any($event))">
        <ion-refresher-content pullingText="Pociągnij, aby odświeżyć prognozy" refreshingText="Odświeżam…" />
      </ion-refresher>
      <div class="page-narrow">
        @for (f of favorites(); track f.id) {
          <article class="fav k-card">
            <button type="button" class="main" (click)="open(f)">
              <k-wait-badge [wait]="f.item.wait" />
              <div class="body">
                <h3>{{ name(f) }}</h3>
                <p class="benefit">{{ f.item.benefitLabel }}</p>
                <p class="muted">{{ f.item.addressLabel }}</p>
                <p class="muted small">
                  {{ f.item.situationDate ? 'prognoza NFZ z ' + date(f.item.situationDate) : 'brak daty prognozy' }}
                </p>
              </div>
            </button>
            <div class="actions">
              @if (f.item.primaryPhone; as phone) {
                <ion-button color="tertiary" (click)="actions.call(phone.href)" [attr.aria-label]="'Zadzwoń: ' + phone.display">
                  <ion-icon slot="start" name="call-outline" aria-hidden="true" /> Zadzwoń
                </ion-button>
              }
              <ion-button
                fill="outline"
                (click)="toggleWatch(f)"
                [attr.aria-pressed]="isWatched(f)"
                [attr.aria-label]="isWatched(f) ? 'Wyłącz powiadomienia o krótszym terminie' : 'Powiadom o krótszym terminie'"
              >
                <ion-icon slot="start" [name]="isWatched(f) ? 'notifications' : 'notifications-outline'" aria-hidden="true" />
                {{ isWatched(f) ? 'Powiadamiam' : 'Powiadom' }}
              </ion-button>
              <ion-button fill="clear" color="medium" (click)="remove(f)" [attr.aria-label]="'Usuń z ulubionych: ' + name(f)">
                <ion-icon slot="icon-only" name="trash-outline" />
              </ion-button>
            </div>
          </article>
        } @empty {
          <k-empty-state
            illustration="star"
            title="Brak ulubionych placówek"
            text="W szczegółach placówki dotknij gwiazdki, aby mieć ją zawsze pod ręką – z ostatnią prognozą i szybkim telefonem."
          />
        }
        @if (refreshing()) {
          <p class="muted center" role="status">Odświeżam prognozy…</p>
        }
      </div>
    </ion-content>
  `,
  styles: `
    .fav { padding: 14px; margin-bottom: 12px; }
    .main { all: unset; box-sizing: border-box; cursor: pointer; width: 100%; display: flex; gap: 14px; align-items: flex-start;
      &:focus-visible { outline: 3px solid var(--ion-color-primary); outline-offset: 4px; border-radius: 10px; } }
    .body { flex: 1; min-width: 0; }
    h3 { margin: 0 0 4px; font-size: 1.05rem; font-weight: 700; overflow-wrap: anywhere; }
    p { margin: 0 0 3px; line-height: 1.35; }
    .benefit { color: var(--ion-color-primary); font-weight: 600; font-size: 0.88rem; }
    .small { font-size: 0.78rem; }
    .actions { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 12px; ion-button { margin: 0; } ion-button:not([fill='clear']) { flex: 1 1 130px; } }
    .center { text-align: center; }
  `,
})
export class FavoritesPage {
  private readonly repo = inject(FavoritesRepository);
  private readonly search = inject(SearchService);
  private readonly watches = inject(WatchesRepository);
  private readonly bg = inject(BackgroundSyncService);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastController);
  readonly actions = inject(ActionsService);

  readonly favorites = this.repo.favorites;
  readonly refreshing = signal(false);
  private readonly watchedIds = computed(() => new Set(this.watches.places().map((p) => p.id)));

  name = (f: Favorite) => displayName(f.item);
  date = (iso: string) => formatDate(iso);
  isWatched = (f: Favorite) => this.watchedIds().has(f.id);

  open(f: Favorite): void {
    void this.router.navigate(['/place', f.id], { state: { item: { ...f.item, distanceKm: null } } });
  }

  async refresh(ev: CustomEvent): Promise<void> {
    this.refreshing.set(true);
    try {
      for (const f of this.favorites()) {
        try {
          const { item } = await this.search.queue(f.id, true);
          await this.repo.refreshItem(item);
        } catch {
          /* keep last known */
        }
      }
    } finally {
      this.refreshing.set(false);
      (ev.target as HTMLIonRefresherElement).complete();
    }
  }

  async toggleWatch(f: Favorite): Promise<void> {
    try {
      const on = await this.watches.togglePlace(f.item);
      await this.actions.tap(on ? 'medium' : 'light');
      await this.bg.sync();
    } catch (e) {
      const t = await this.toast.create({ message: e instanceof WatchLimitError ? e.message : 'Nie udało się zapisać.', duration: 2500 });
      await t.present();
    }
  }

  async remove(f: Favorite): Promise<void> {
    await this.repo.remove(f.id);
    const t = await this.toast.create({
      message: 'Usunięto z ulubionych.',
      duration: 3000,
      buttons: [{ text: 'Cofnij', handler: () => void this.repo.toggle(f.item) }],
    });
    await t.present();
  }
}
