import { Component, ElementRef, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import {
  ActionSheetController,
  IonButton,
  IonButtons,
  IonChip,
  IonContent,
  IonHeader,
  IonIcon,
  IonItem,
  IonLabel,
  IonList,
  IonSearchbar,
  IonTitle,
  IonToolbar,
  ModalController,
  ToastController,
} from '@ionic/angular';
import { BenefitsRepository } from '../../core/data/benefits.repository';
import { CerRepository, cerOnlyEntryForTerm } from '../../core/data/cer';
import { forWhomLabel } from '../../core/data/people';
import { CoachService } from '../../core/platform/coach.service';
import { DeviceSupportService } from '../../core/platform/device-support';
import { RecentSearchesRepository, RecentSearch } from '../../core/data/recent-searches.repository';
import { radiusLabel } from '../../core/data/results';
import { SearchStore } from '../../core/data/search.store';
import { SettingsService } from '../../core/data/settings.service';
import { BenefitTarget, CHILD_AGE_LABELS, ChildAge } from '../../core/domain/models';
import { Suggestion, synonymTarget, SynonymEntry } from '../../core/search/search-engine';
import { mentionsChild, normalizePl } from '../../core/util/text';
import { CerNoticeComponent } from '../../shared/cer-notice.component';
import { LocationPickerComponent, LocationPickerResult } from '../../shared/location-picker.component';

@Component({
  selector: 'k-search',
  imports: [IonHeader, IonToolbar, IonTitle, IonButtons, IonButton, IonIcon, IonContent, IonSearchbar, IonList, IonItem, IonLabel, IonChip, CerNoticeComponent],
  templateUrl: './search.page.html',
  styleUrl: './search.page.scss',
})
export class SearchPage {
  private readonly router = inject(Router);
  private readonly modal = inject(ModalController);
  private readonly actionSheet = inject(ActionSheetController);
  private readonly toast = inject(ToastController);
  private readonly device = inject(DeviceSupportService);
  private readonly benefits = inject(BenefitsRepository);
  private readonly recentRepo = inject(RecentSearchesRepository);
  private readonly settings = inject(SettingsService);
  readonly store = inject(SearchStore);
  private readonly coach = inject(CoachService);
  private readonly cer = inject(CerRepository);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  readonly term = signal('');
  readonly suggestions = signal<Suggestion[]>([]);
  readonly showUrgentInfo = signal(false);
  /** voice search: offered only where speech recognition works */
  readonly voice = signal(false);
  readonly listening = signal(false);
  /** caregiver mode: the people to search for, besides the user */
  readonly people = computed(() => (this.settings.settings().caregiver ? this.settings.settings().people : []));
  readonly recent = this.recentRepo.recent;

  /** Tests NFZ does not publish in "Terminy leczenia" (checked against API v1.4 dictionary). */
  readonly notPublishedHint = computed(() =>
    /\b(usg|rtg|rentgen|densytometr|holter|echo|ekg|spirometr|morfolog|badani[ae] krwi)/.test(normalizePl(this.term()))
      ? 'Badań takich jak USG, RTG czy EKG NFZ nie publikuje w „Terminach leczenia”. Zwykle wykonuje się je w przychodni na zlecenie lekarza – zapytaj w rejestracji. Poniżej poradnie, które mogą Ci pomóc.'
      : null,
  );

  /** "kardiolog", "mammografia": booked only through e-Rejestracja, not in "Terminy leczenia" */
  readonly cerHint = computed(() => cerOnlyEntryForTerm(this.term(), this.cer.data().entries));

  constructor() {
    void this.cer.load();
    void this.device.speechAvailable().then((ok) => this.voice.set(ok));
  }

  /** "Powiedz, czego szukasz": what was said goes into the box, with its suggestions. */
  async speak(): Promise<void> {
    this.listening.set(true);
    const text = await this.device.recognizeSpeech('Powiedz, czego szukasz, np. „lekarz od oczu”');
    this.listening.set(false);
    if (!text) {
      const t = await this.toast.create({ message: 'Nie usłyszeliśmy. Spróbuj jeszcze raz albo wpisz, czego szukasz.', duration: 3000, position: 'top' });
      await t.present();
      return;
    }
    this.onInput(text);
  }

  readonly popular = computed(() => (this.benefits.ready() ? this.benefits.engine.popular(12) : []));
  readonly locationLabel = computed(() => {
    const loc = this.store.location();
    if (!loc) return 'Cała Polska';
    return this.store.radius() === 'country' ? 'Cała Polska' : `${loc.name} · ${radiusLabel(this.store.radius())}`;
  });
  readonly childLabel = computed(() => {
    const c = this.store.child();
    return c ? `Dla dziecka · ${CHILD_AGE_LABELS[c]}` : 'Dla dziecka';
  });

  ionViewDidEnter(): void {
    // one tip for the search box: with the microphone when voice search is offered
    void this.device.speechAvailable().then((voice) => {
      const seen = this.settings.settings().tipsSeen;
      if (!seen.includes('search') && !seen.includes('search-voice')) {
        this.coach.offerWhenReady(voice ? 'search-voice' : 'search', this.host.nativeElement, 'ion-searchbar.big-search');
      }
    });
  }

  ionViewWillLeave(): void {
    this.coach.leave();
  }

  onInput(value: string): void {
    this.term.set(value);
    // debounce (300 ms) is done by ion-searchbar; matching is local, no API call
    this.suggestions.set(value.trim().length >= 2 ? this.benefits.engine.suggest(value, 8) : []);
  }

  submit(): void {
    // Enter can come before the searchbar's 300 ms debounce: match what is typed now
    const typed = this.host.nativeElement.querySelector<HTMLInputElement>('ion-searchbar.big-search input')?.value;
    if (typed !== undefined && typed !== this.term()) this.onInput(typed);
    const first = this.suggestions()[0];
    if (first) void this.choose(first.target);
    else if (this.term().trim().length >= 3) this.openFacility(this.term());
  }

  chooseSynonym(entry: SynonymEntry): void {
    void this.choose(synonymTarget(entry));
  }

  async choose(target: BenefitTarget): Promise<void> {
    // "okulista dla dziecka" typed, but the child option is off: ask for the age first.
    if (mentionsChild(this.term()) && !this.store.child()) {
      const age = await this.askChildAge();
      if (age) this.store.child.set(age);
    }
    const query = this.store.buildQuery(target);
    void this.store.run(query);
    this.term.set('');
    this.suggestions.set([]);
    void this.router.navigate(['/results']);
  }

  openRecent(r: RecentSearch): void {
    // keep the current location/radius, but restore what and for whom
    const s = this.settings.settings();
    const person = r.query.forWhom && s.caregiver ? s.people.find((p) => p.id === r.query.forWhom!.id) : undefined;
    if ((person?.id ?? null) !== s.activePersonId) void this.setPerson(person?.id ?? null);
    this.store.urgent.set(r.query.urgent);
    this.store.child.set(r.query.child);
    void this.choose(r.query.target);
  }

  removeRecent(r: RecentSearch, e: Event): void {
    e.stopPropagation();
    void this.recentRepo.remove(r.id);
  }

  toggleUrgent(): void {
    this.store.urgent.update((v) => !v);
    this.showUrgentInfo.set(this.store.urgent());
  }

  async toggleChild(): Promise<void> {
    if (this.store.child()) {
      this.store.child.set(null);
      return;
    }
    const age = await this.askChildAge();
    if (age) this.store.child.set(age);
  }

  private async askChildAge(): Promise<ChildAge | null> {
    const sheet = await this.actionSheet.create({
      header: 'Wiek dziecka',
      subHeader: 'Pokażemy poradnie dziecięce i miejsca przyjmujące dzieci w tym wieku.',
      buttons: [
        ...(Object.keys(CHILD_AGE_LABELS) as ChildAge[]).map((age) => ({ text: CHILD_AGE_LABELS[age], data: age })),
        { text: 'Anuluj', role: 'cancel' },
      ],
    });
    await sheet.present();
    const { data, role } = await sheet.onDidDismiss<ChildAge>();
    return role === 'cancel' || role === 'backdrop' ? null : (data ?? null);
  }

  async pickLocation(): Promise<void> {
    const m = await this.modal.create({
      component: LocationPickerComponent,
      componentProps: {
        initialRadius: this.store.radius(),
        initialLocation: this.store.location(),
        heading: this.store.person() ? `Okolica: ${this.store.person()!.name}` : 'Twoja okolica',
      },
    });
    await m.present();
    const { data, role } = await m.onWillDismiss<LocationPickerResult>();
    if (role !== 'confirm' || !data) return;
    this.store.locationOverride.set(null);
    this.store.radiusOverride.set(null);
    const person = this.store.person();
    if (person) {
      // searching for someone else: this is where they live
      const people = this.settings.settings().people.map((p) => (p.id === person.id ? { ...p, location: data.location, radius: data.radius } : p));
      await this.settings.update({ people });
      return;
    }
    await this.settings.update({ location: data.location, radius: data.radius });
  }

  /** Search by facility name, optionally starting with what was typed. */
  openFacility(term?: string): void {
    const q = term?.trim();
    this.term.set('');
    this.suggestions.set([]);
    void this.router.navigate(['/facility'], q ? { queryParams: { q } } : {});
  }

  openCer(): void {
    void this.router.navigate(['/cer']);
  }

  openSettings(): void {
    void this.router.navigate(['/settings']);
  }

  recentLabel(r: RecentSearch): string {
    const extra = [r.query.child ? 'dla dziecka' : null, r.query.urgent ? 'pilne' : null].filter(Boolean).join(', ');
    const label = forWhomLabel(r.query.target.label, r.query.forWhom);
    return extra ? `${label} (${extra})` : label;
  }

  /** Caregiver mode: search for the user (null) or a close person. */
  async setPerson(id: string | null): Promise<void> {
    this.store.locationOverride.set(null);
    this.store.radiusOverride.set(null);
    await this.settings.update({ activePersonId: id });
  }
}
