import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { Router } from '@angular/router';
import {
  ActionSheetController,
  AlertController,
  IonBackButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonIcon,
  IonItem,
  IonLabel,
  IonList,
  IonListHeader,
  IonNote,
  IonSelect,
  IonSelectOption,
  IonTitle,
  IonToggle,
  IonToolbar,
  ModalController,
  ToastController,
} from '@ionic/angular';
import { NfzApiService, NFZ_API_BASE } from '../../core/api/nfz-api.service';
import { AppointmentsRepository } from '../../core/data/appointments.repository';
import { BenefitsRepository } from '../../core/data/benefits.repository';
import { FavoritesRepository } from '../../core/data/favorites.repository';
import { RecentSearchesRepository } from '../../core/data/recent-searches.repository';
import { radiusLabel } from '../../core/data/results';
import { SettingsService, ThemeMode } from '../../core/data/settings.service';
import { WatchesRepository } from '../../core/data/watches.repository';
import { GeocodingService } from '../../core/geo/geocoding.service';
import { BackgroundSyncService } from '../../core/notifications/background-sync.service';
import { NotificationsService } from '../../core/notifications/notifications.service';
import { BackgroundHealthService } from '../../core/notifications/background-health.service';
import { ActionsService, REPO_URL, STORE_URL } from '../../core/platform/actions.service';
import { DeviceSupportService } from '../../core/platform/device-support';
import { CoachService } from '../../core/platform/coach.service';
import { MAX_NAME_LENGTH, MAX_PEOPLE, cleanPersonName, newPersonId } from '../../core/data/people';
import { Person } from '../../core/domain/models';
import { LocationPickerComponent, LocationPickerResult } from '../../shared/location-picker.component';
import { version } from '../../../../package.json';

export const PRIVACY_URL = 'https://hubertkubiak.github.io/kolejkomat/privacy.html';
export const APP_VERSION: string = version;

@Component({
  selector: 'k-settings',
  imports: [
    IonHeader,
    IonToolbar,
    IonTitle,
    IonButtons,
    IonBackButton,
    IonContent,
    IonList,
    IonListHeader,
    IonItem,
    IonLabel,
    IonNote,
    IonToggle,
    IonSelect,
    IonSelectOption,
    IonIcon,
  ],
  templateUrl: './settings.page.html',
  styles: `
    ion-list { margin-bottom: 8px; }
    ion-list-header { font-weight: 800; font-size: 0.85rem; text-transform: uppercase; letter-spacing: 0.06em; color: var(--k-muted); }
    .about p { margin: 0 0 10px; line-height: 1.45; font-size: 0.92rem; }
    .about { padding: 4px 20px 16px; }
    .version { cursor: default; user-select: none; }
  `,
})
export class SettingsPage implements OnInit {
  private readonly router = inject(Router);
  private readonly modal = inject(ModalController);
  private readonly actionSheet = inject(ActionSheetController);
  private readonly alert = inject(AlertController);
  private readonly toast = inject(ToastController);
  private readonly api = inject(NfzApiService);
  private readonly geo = inject(GeocodingService);
  private readonly benefits = inject(BenefitsRepository);
  private readonly favorites = inject(FavoritesRepository);
  private readonly recent = inject(RecentSearchesRepository);
  private readonly watches = inject(WatchesRepository);
  private readonly appointments = inject(AppointmentsRepository);
  private readonly notifications = inject(NotificationsService);
  private readonly bg = inject(BackgroundSyncService);
  readonly actions = inject(ActionsService);
  readonly device = inject(DeviceSupportService);
  private readonly health = inject(BackgroundHealthService);
  readonly settingsService = inject(SettingsService);
  readonly s = this.settingsService.settings;
  private readonly coach = inject(CoachService);

  readonly apiVersion = signal<string>('sprawdzam…');
  readonly dictionarySize = this.benefits.dictionarySize;
  readonly appVersion = APP_VERSION;
  readonly apiUrl = NFZ_API_BASE;
  readonly repoUrl = REPO_URL;
  readonly privacyUrl = PRIVACY_URL;
  readonly storeUrl = STORE_URL;
  readonly feedbackUrl = REPO_URL + '/issues/new/choose';

  readonly backgroundLabel = computed(() => {
    const last = this.health.lastRunAt();
    const when = last ? `ostatnio ${new Date(last).toLocaleString('pl-PL', { day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' })}` : 'jeszcze nie uruchomione';
    const battery = this.health.batteryOptimized();
    const mode = battery === true ? 'oszczędzanie baterii włączone (może opóźniać)' : battery === false ? 'bateria bez ograniczeń' : '';
    return [when, mode].filter(Boolean).join(' · ');
  });
  private versionTaps = 0;

  readonly locationLabel = computed(() => {
    const loc = this.s().location;
    return loc ? `${loc.name} · ${radiusLabel(this.s().radius)}` : 'nie ustawiono (cała Polska)';
  });

  readonly maxPeople = MAX_PEOPLE;

  personLocation(p: Person): string {
    return p.location ? `${p.location.name} · ${radiusLabel(p.radius)}` : 'okolica jak Twoja – dotknij, aby zmienić';
  }

  async setCaregiver(on: boolean): Promise<void> {
    await this.settingsService.update(on ? { caregiver: true } : { caregiver: false, activePersonId: null });
  }

  /** Name first (e.g. "Mama"), then where they live; the town can be skipped. */
  async addPerson(): Promise<void> {
    const name = await this.askName('Dodaj bliską osobę', '');
    if (!name) return;
    const person: Person = { id: newPersonId(), name, location: null, radius: this.s().radius };
    await this.settingsService.update({ people: [...this.s().people, person] });
    await this.pickPersonLocation(person);
  }

  async editPerson(p: Person): Promise<void> {
    const sheet = await this.actionSheet.create({
      header: p.name,
      buttons: [
        { text: 'Zmień miejscowość', data: 'location' },
        { text: 'Zmień imię', data: 'name' },
        { text: 'Usuń', role: 'destructive', data: 'delete' },
        { text: 'Anuluj', role: 'cancel' },
      ],
    });
    await sheet.present();
    const { data } = await sheet.onDidDismiss<string>();
    if (data === 'location') await this.pickPersonLocation(p);
    if (data === 'name') {
      const name = await this.askName('Zmień imię', p.name);
      if (name) await this.updatePerson(p.id, { name });
    }
    if (data === 'delete') {
      await this.settingsService.update({
        people: this.s().people.filter((x) => x.id !== p.id),
        activePersonId: this.s().activePersonId === p.id ? null : this.s().activePersonId,
      });
    }
  }

  private async pickPersonLocation(p: Person): Promise<void> {
    const m = await this.modal.create({ component: LocationPickerComponent, componentProps: { initialRadius: p.radius, initialLocation: p.location, heading: `Okolica: ${p.name}` } });
    await m.present();
    const { data, role } = await m.onWillDismiss<LocationPickerResult>();
    if (role === 'confirm' && data) await this.updatePerson(p.id, { location: data.location, radius: data.radius });
  }

  private async updatePerson(id: string, patch: Partial<Person>): Promise<void> {
    await this.settingsService.update({ people: this.s().people.map((x) => (x.id === id ? { ...x, ...patch } : x)) });
  }

  private async askName(header: string, value: string): Promise<string | null> {
    const a = await this.alert.create({
      header,
      inputs: [{ name: 'name', type: 'text', value, placeholder: 'np. Mama', attributes: { maxlength: MAX_NAME_LENGTH, autocapitalize: 'sentences' } }],
      buttons: [
        { text: 'Anuluj', role: 'cancel' },
        { text: 'Zapisz', role: 'confirm' },
      ],
    });
    await a.present();
    const input = a.querySelector('input');
    input?.focus(); // ready to type, without tapping the field first
    // the keyboard's Enter ("OK") saves, as the Zapisz button does
    input?.addEventListener('keyup', (e) => e.key === 'Enter' && void a.dismiss({ values: { name: input.value } }, 'confirm'));
    const { data, role } = await a.onDidDismiss<{ values: { name: string } }>();
    return role === 'confirm' ? cleanPersonName(data?.values.name ?? '') : null;
  }

  readonly thresholdPercentOptions = [10, 20, 30, 50];
  readonly thresholdDaysOptions = [3, 7, 14, 30];

  async ngOnInit(): Promise<void> {
    void this.health.refresh();
    try {
      const v = await this.api.version();
      const a = v['api-version'];
      this.apiVersion.set(`${a.major}.${a.minor}.${a.patch}${a.deprecated ? ' (przestarzała)' : ''}`);
    } catch {
      this.apiVersion.set('niedostępna (offline)');
    }
  }

  async pickLocation(): Promise<void> {
    const m = await this.modal.create({ component: LocationPickerComponent, componentProps: { initialRadius: this.s().radius, initialLocation: this.s().location } });
    await m.present();
    const { data, role } = await m.onWillDismiss<LocationPickerResult>();
    if (role === 'confirm' && data) await this.settingsService.update({ location: data.location, radius: data.radius });
  }

  async setNotifications(on: boolean): Promise<void> {
    if (on) await this.notifications.ensurePermission();
    await this.settingsService.update({ notificationsEnabled: on });
    await this.bg.sync();
  }

  async setThreshold(key: 'percent' | 'days', value: number): Promise<void> {
    await this.settingsService.update({ thresholds: { ...this.s().thresholds, [key]: Number(value) } });
    await this.bg.sync();
  }

  setTheme(theme: ThemeMode): void {
    void this.settingsService.update({ theme });
  }

  setTips(on: boolean): void {
    void this.coach.setEnabled(on);
  }

  setLargeText(on: boolean): void {
    void this.settingsService.update({ largeText: on });
  }

  async clearCache(): Promise<void> {
    const n = await this.api.clearCache();
    await this.geo.clear();
    await this.benefits.clear();
    await this.show(`Wyczyszczono dane podręczne (${n} odpowiedzi API, geokodowanie, słownik).`);
  }

  async clearAll(): Promise<void> {
    const a = await this.alert.create({
      header: 'Usunąć wszystkie dane?',
      message: 'Usuniemy ulubione, obserwowane, terminy wizyt, historię wyszukiwań i ustawienia. Tej operacji nie można cofnąć.',
      buttons: [
        { text: 'Anuluj', role: 'cancel' },
        { text: 'Usuń', role: 'destructive' },
      ],
    });
    await a.present();
    if ((await a.onDidDismiss()).role !== 'destructive') return;
    for (const appt of this.appointments.appointments()) await this.notifications.cancel(appt.notificationId);
    await Promise.all([this.favorites.clear(), this.recent.clear(), this.watches.clear(), this.appointments.clear(), this.api.clearCache(), this.geo.clear()]);
    await this.settingsService.reset();
    await this.bg.sync();
    await this.show('Usunięto wszystkie dane z telefonu.');
  }

  async refreshDictionary(): Promise<void> {
    try {
      const n = await this.benefits.refreshDictionary();
      await this.show(`Pobrano słownik świadczeń NFZ (${n} nazw).`);
    } catch {
      await this.show('Nie udało się pobrać słownika. Sprawdź połączenie.');
    }
  }

  tapVersion(): void {
    if (++this.versionTaps >= 7) {
      this.versionTaps = 0;
      const debug = !this.s().debug;
      void this.settingsService.update({ debug });
      void this.show(debug ? 'Włączono tryb debug (symulacja spadków w Obserwowanych).' : 'Wyłączono tryb debug.');
    }
  }

  howItWorks(): void {
    void this.router.navigate(['/how-it-works']);
  }

  private async show(message: string): Promise<void> {
    const t = await this.toast.create({ message, duration: 2500 });
    await t.present();
  }
}
