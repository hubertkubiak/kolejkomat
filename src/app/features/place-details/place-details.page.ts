import { Component, ElementRef, computed, inject, input, OnInit, signal } from '@angular/core';
import { Router } from '@angular/router';
import { CoachService } from '../../core/platform/coach.service';
import { isQueueGone } from '../../core/api/request-queue';
import { SearchStore } from '../../core/data/search.store';
import {
  IonBackButton,
  IonButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonIcon,
  IonItem,
  IonLabel,
  IonList,
  IonNote,
  IonSkeletonText,
  IonTitle,
  IonToolbar,
  ModalController,
  ToastController,
  AlertController,
} from '@ionic/angular';
import { NfzApiService } from '../../core/api/nfz-api.service';
import { Appointment, AppointmentsRepository, daysUntil, otherQueueForSameBenefit } from '../../core/data/appointments.repository';
import { BenefitsRepository } from '../../core/data/benefits.repository';
import { FavoritesRepository } from '../../core/data/favorites.repository';
import { friendlyError } from '../../core/data/search.store';
import { SearchService } from '../../core/data/search.service';
import { activePerson, personRef } from '../../core/data/people';
import { SettingsService } from '../../core/data/settings.service';
import { WatchesRepository, WatchLimitError } from '../../core/data/watches.repository';
import { displayName, mapQueue } from '../../core/domain/mappers';
import { AMENITY_ICONS, AMENITY_LABELS, AmenityKey, QueueItem, QueueResult } from '../../core/domain/models';
import { BackgroundSyncService } from '../../core/notifications/background-sync.service';
import { hashId, NotificationsService } from '../../core/notifications/notifications.service';
import { ActionsService } from '../../core/platform/actions.service';
import { ReviewService } from '../../core/platform/review.service';
import { formatDate, formatDistance, monthLocative, plural, websiteHref } from '../../core/util/format';
import { ageLabel, dataAgeDays, STALE_AFTER_DAYS } from '../../core/util/freshness';
import { waitPhrase } from '../../core/util/pcus';
import { EmptyStateComponent } from '../../shared/empty-state.component';
import { WaitBadgeComponent } from '../../shared/wait-badge.component';
import { ResultsMapComponent } from '../map/results-map.component';
import { AppointmentFormComponent, AppointmentFormResult } from './appointment-form.component';
import { CallChecklistComponent } from './call-checklist.component';

const AMENITY_ORDER: AmenityKey[] = ['elevator', 'ramp', 'toilet', 'carPark', 'wheelchairs', 'automaticDoor', 'corridors', 'ac'];

@Component({
  selector: 'k-place-details',
  imports: [
    IonHeader,
    IonToolbar,
    IonTitle,
    IonButtons,
    IonBackButton,
    IonButton,
    IonIcon,
    IonContent,
    IonList,
    IonItem,
    IonLabel,
    IonNote,
    IonSkeletonText,
    WaitBadgeComponent,
    EmptyStateComponent,
    ResultsMapComponent,
    CallChecklistComponent,
  ],
  templateUrl: './place-details.page.html',
  styleUrl: './place-details.page.scss',
})
export class PlaceDetailsPage implements OnInit {
  readonly id = input.required<string>();

  private readonly router = inject(Router);
  private readonly coach = inject(CoachService);
  private readonly store = inject(SearchStore);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly search = inject(SearchService);
  private readonly api = inject(NfzApiService);
  private readonly favorites = inject(FavoritesRepository);
  private readonly watches = inject(WatchesRepository);
  private readonly appointments = inject(AppointmentsRepository);
  private readonly benefits = inject(BenefitsRepository);
  private readonly notifications = inject(NotificationsService);
  private readonly bg = inject(BackgroundSyncService);
  private readonly settings = inject(SettingsService);
  private readonly modal = inject(ModalController);
  private readonly toast = inject(ToastController);
  private readonly alert = inject(AlertController);
  private readonly review = inject(ReviewService);
  readonly actions = inject(ActionsService);

  readonly item = signal<QueueResult | null>(null);
  readonly loading = signal(true);
  readonly offline = signal(false);
  readonly error = signal<string | null>(null);
  readonly otherPlaces = signal<QueueItem[]>([]);

  readonly name = computed(() => (this.item() ? displayName(this.item()!) : ''));
  readonly isFavorite = computed(() => !!this.item() && this.favorites.ids().has(this.item()!.id));
  readonly isWatched = computed(() => {
    const i = this.item();
    return !!i && this.watches.places().some((p) => p.id === i.id);
  });
  readonly appointment = computed<Appointment | undefined>(() => {
    const i = this.item();
    return i ? this.appointments.appointments().find((a) => a.queueId === i.id) : undefined;
  });
  readonly appointmentInDays = computed(() => {
    const a = this.appointment();
    return a ? daysUntil(a.date) : null;
  });
  /** A watched search with this benefit that currently finds something sooner than the booked visit. */
  readonly fasterElsewhere = computed(() => {
    const i = this.item();
    const days = this.appointmentInDays();
    if (!i || days === null) return null;
    const candidates = this.watches
      .searches()
      .filter((w) => w.query.target.benefits.includes(i.benefit) || w.query.target.kidsBenefits?.includes(i.benefit))
      .filter((w) => w.last?.days !== null && w.last?.days !== undefined && w.last.days < days - 3 && w.last.queueId !== i.id);
    return candidates.sort((a, b) => (a.last!.days ?? 0) - (b.last!.days ?? 0))[0] ?? null;
  });

  readonly statsSentences = computed(() => {
    const s = this.item()?.stats;
    if (!s) return [];
    const out: string[] = [];
    if (s.awaiting !== null && s.awaiting > 0) out.push(`W kolejce czeka ${s.awaiting} ${plural(s.awaiting, 'osoba', 'osoby', 'osób')}.`);
    if (s.removed !== null && s.removed > 0) {
      out.push(`${capitalize(monthLocative(s.update))} przyjęto ${s.removed} ${plural(s.removed, 'osobę', 'osoby', 'osób')}.`);
    }
    if (s.averagePeriod !== null && s.averagePeriod > 0) out.push(`Średni czas oczekiwania: ${s.averagePeriod} ${plural(s.averagePeriod, 'dzień', 'dni', 'dni')}.`);
    return out;
  });

  /** Spec 5.5 (funkcja nr 3): rough "how long will it take" from queue size and admission pace. */
  readonly estimate = computed(() => {
    const s = this.item()?.stats;
    if (!s || !s.awaiting || !s.removed || s.awaiting <= 0 || s.removed <= 0) return null;
    const months = s.awaiting / s.removed;
    const days = Math.round(months * 30);
    const label =
      months < 1 ? `mniej niż miesiąc` : months < 12 ? `ok. ${Math.round(months)} ${plural(Math.round(months), 'miesiąc', 'miesiące', 'miesięcy')}` : `ok. ${(months / 12).toFixed(1).replace('.', ',')} roku`;
    // bar: one segment per month of admissions, capped for display
    const segments = Math.min(24, Math.max(1, Math.ceil(months)));
    return { months, days, label, perMonth: s.removed, awaiting: s.awaiting, segments: Array.from({ length: segments }, (_, i) => i) };
  });

  readonly amenities = computed(() => {
    const i = this.item();
    if (!i) return [];
    return AMENITY_ORDER.map((k) => ({ key: k, label: AMENITY_LABELS[k], icon: AMENITY_ICONS[k], value: i.amenities[k] }));
  });

  readonly noReferral = computed(() => !!this.item() && this.benefits.isNoReferral(this.item()!.benefit));
  readonly website = computed(() => websiteHref(this.item()?.website));
  readonly asOf = computed(() => formatDate(this.item()?.situationDate));
  /** "47 dni" when the forecast is outdated, otherwise null. */
  readonly staleAge = computed(() => {
    const age = dataAgeDays(this.item()?.situationDate);
    return age !== null && age > STALE_AFTER_DAYS ? ageLabel(age) : null;
  });
  readonly distance = computed(() => {
    const d = this.item()?.distanceKm;
    return d !== null && d !== undefined ? formatDistance(d) : '';
  });

  openCerGuide(): void {
    void this.router.navigate(['/cer']);
  }

  ionViewDidEnter(): void {
    this.coach.offerWhenReady('details-appointment', this.host.nativeElement, '[data-cy=have-appointment]');
  }

  ionViewWillLeave(): void {
    this.coach.leave();
  }

  ngOnInit(): void {
    const fromState = (this.router.currentNavigation()?.extras.state ?? history.state)?.['item'] as QueueResult | undefined;
    if (fromState && fromState.id === this.id()) {
      this.item.set(fromState);
      this.loading.set(false);
    } else {
      const fav = this.favorites.favorites().find((f) => f.id === this.id())?.item ?? this.watches.places().find((p) => p.id === this.id())?.item;
      if (fav) {
        this.item.set({ ...fav, distanceKm: null });
        this.loading.set(false);
      }
    }
    void this.load();
  }

  /** NFZ no longer publishes this queue */
  readonly gone = signal(false);

  /** The queue is gone: the same benefit around the current area. */
  searchInstead(): void {
    const i = this.item();
    if (!i) return;
    this.store.searchBenefit(i);
    void this.router.navigate(['/results']);
  }

  async load(force = false): Promise<void> {
    this.error.set(null);
    this.gone.set(false);
    try {
      const { item, offline } = await this.search.queue(this.id(), force);
      const prev = this.item();
      const center = this.settings.location()?.coords ?? null;
      const located = this.search.locate(item, center);
      this.item.set({ ...located, distanceKm: located.distanceKm ?? prev?.distanceKm ?? null, coords: located.coords ?? prev?.coords ?? null });
      this.offline.set(offline);
      void this.favorites.refreshItem(item);
      if (item.manyPlaces) void this.loadOtherPlaces(item);
    } catch (e) {
      if (isQueueGone(e)) this.gone.set(true);
      else if (!this.item()) this.error.set(friendlyError(e));
      else this.offline.set(true);
    } finally {
      this.loading.set(false);
    }
  }

  private async loadOtherPlaces(item: QueueItem): Promise<void> {
    try {
      const res = await this.api.manyPlaces(item.id);
      const attrs = res.data.data.attributes;
      const list = (attrs.places ?? [])
        .filter((p) => p.id !== item.id)
        .map((p) => mapQueue(p, { benefit: attrs.benefit, provider: attrs.provider, case: item.case }));
      this.otherPlaces.set(list);
    } catch {
      this.otherPlaces.set([]);
    }
  }

  openOther(q: QueueItem): void {
    void this.router.navigate(['/place', q.id], { state: { item: { ...q, distanceKm: null } } });
  }

  async toggleFavorite(): Promise<void> {
    const i = this.item();
    if (!i) return;
    const added = await this.favorites.toggle(i);
    await this.actions.tap(added ? 'medium' : 'light');
    await this.showToast(added ? 'Dodano do ulubionych.' : 'Usunięto z ulubionych.');
  }

  async toggleWatch(): Promise<void> {
    const i = this.item();
    if (!i) return;
    try {
      const on = await this.watches.togglePlace(i, personRef(activePerson(this.settings.settings())));
      await this.actions.tap(on ? 'medium' : 'light');
      if (on) await this.notifications.ensurePermission();
      await this.bg.sync();
      await this.showToast(on ? 'Powiadomimy Cię, gdy prognoza w tej placówce wyraźnie się skróci.' : 'Wyłączono powiadomienia dla tej placówki.');
    } catch (e) {
      await this.showToast(e instanceof WatchLimitError ? e.message : 'Nie udało się zapisać.');
    }
  }

  async share(): Promise<void> {
    const i = this.item();
    if (!i) return;
    const r = await this.actions.share(i);
    if (r === 'copied') await this.showToast('Skopiowano opis placówki do schowka.');
  }

  async editAppointment(): Promise<void> {
    const i = this.item();
    if (!i) return;
    const s = this.settings.settings();
    const m = await this.modal.create({
      component: AppointmentFormComponent,
      componentProps: {
        existing: this.appointment() ?? null,
        people: s.caregiver ? s.people : [],
        defaultFor: personRef(activePerson(s)),
      },
    });
    await m.present();
    const { data, role } = await m.onWillDismiss<AppointmentFormResult>();
    if (role !== 'save' || !data) return;

    const notificationId = hashId('appt:' + i.id);
    await this.notifications.cancel(notificationId);
    const appt: Appointment = {
      queueId: i.id,
      date: data.date,
      time: data.time,
      note: data.note,
      item: i,
      notificationId,
      createdAt: Date.now(),
      ...(data.forWhom ? { forWhom: data.forWhom } : {}),
    };
    await this.appointments.save(appt);

    // reminder the day before at 18:00 (or 24 h before the visit when the time is known)
    const visit = new Date(`${data.date}T${data.time ?? '09:00'}:00`);
    const remindAt = data.time ? new Date(visit.getTime() - 24 * 3600 * 1000) : new Date(new Date(`${data.date}T18:00:00`).getTime() - 24 * 3600 * 1000);
    if (remindAt.getTime() > Date.now()) {
      await this.notifications.notify(
        {
          id: notificationId,
          title: data.forWhom ? `Jutro wizyta: ${data.forWhom.name}` : 'Jutro masz wizytę',
          body: `${i.benefitLabel} — ${displayName(i)}${data.time ? `, godz. ${data.time}` : ''}. ${i.addressLabel}`,
          route: `/place/${i.id}`,
          at: remindAt,
        },
        'appointments',
      );
    }
    await this.actions.tap('medium');
    const other = otherQueueForSameBenefit(this.appointments.appointments(), appt);
    if (other) await this.askToLeaveOtherQueue(other);
    const t = await this.toast.create({
      message: 'Zapisano termin. Przypomnimy dzień wcześniej.',
      duration: 5000,
      buttons: [{ text: 'Dodaj do kalendarza', handler: () => this.addToCalendar() }],
    });
    await t.present();
    // a good moment for a review: the app just helped to book a visit
    void t.onDidDismiss().then(() => this.review.maybeAsk());
  }

  /** NFZ: one queue per benefit. Offer to call the other place and drop its visit here. */
  private async askToLeaveOtherQueue(other: Appointment): Promise<void> {
    const phone = other.item.primaryPhone;
    const a = await this.alert.create({
      header: 'Zostaw jedną kolejkę',
      message:
        `Masz też wizytę na to samo świadczenie: ${displayName(other.item)}, ${formatDate(other.date)}. ` +
        'Na jedno świadczenie można czekać tylko w jednej kolejce – zadzwoń tam i wypisz się, żeby zwolnić miejsce innym.',
      buttons: [
        ...(phone ? [{ text: `Zadzwoń: ${phone.display}`, handler: () => this.actions.call(phone.href) }] : []),
        {
          text: 'Usuń tamtą wizytę z aplikacji',
          role: 'destructive',
          handler: () => {
            void this.notifications.cancel(other.notificationId);
            void this.appointments.remove(other.queueId);
          },
        },
        { text: 'Później', role: 'cancel' },
      ],
    });
    await a.present();
    await a.onDidDismiss();
  }

  addToCalendar(): void {
    const a = this.appointment();
    const i = this.item();
    if (!a || !i) return;
    this.actions.open(
      this.actions.calendarUrl({
        title: `${i.benefitLabel} (NFZ)`,
        details: [displayName(i), i.primaryPhone ? `Tel.: ${i.primaryPhone.display}` : '', a.note].filter(Boolean).join('\n'),
        location: i.addressLabel,
        date: a.date,
        time: a.time,
      }),
    );
  }

  async removeAppointment(): Promise<void> {
    const a = this.appointment();
    if (!a) return;
    await this.notifications.cancel(a.notificationId);
    await this.appointments.remove(a.queueId);
  }

  openWatch(): void {
    const w = this.fasterElsewhere();
    if (w?.last?.queueId) void this.router.navigate(['/place', w.last.queueId]);
  }

  formatDay = (iso: string) => formatDate(iso);
  waitPhrase = waitPhrase;
  amenityText = (v: boolean | null) => (v === true ? 'Tak' : v === false ? 'Nie' : 'Brak informacji');

  private async showToast(message: string): Promise<void> {
    const t = await this.toast.create({ message, duration: 2500 });
    await t.present();
  }
}

function capitalize(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}
