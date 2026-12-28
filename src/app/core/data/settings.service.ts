import { Injectable, computed, signal } from '@angular/core';
import { Preferences } from '@capacitor/preferences';
import { Person, RadiusOption, UserLocation } from '../domain/models';
import { DEFAULT_THRESHOLDS, DropThresholds } from '../notifications/compare';

export type ThemeMode = 'system' | 'light' | 'dark';

export interface AppSettings {
  onboardingDone: boolean;
  location: UserLocation | null;
  radius: RadiusOption;
  notificationsEnabled: boolean;
  thresholds: DropThresholds;
  theme: ThemeMode;
  largeText: boolean;
  /** Debug tools (simulate drops) — toggled by tapping the version 7 times. */
  debug: boolean;
  /** Watched search shown on the Android home-screen widget. */
  widgetWatchId: string | null;
  /** First-use tips ("dymki") next to the main controls. */
  tips: boolean;
  /** Ids of tips already shown and dismissed. */
  tipsSeen: string[];
  /** Caregiver mode: search, watch and save visits for close people too. */
  caregiver: boolean;
  people: Person[];
  /** Whom the Search screen searches for; null = the user. */
  activePersonId: string | null;
}

export const DEFAULT_SETTINGS: AppSettings = {
  onboardingDone: false,
  location: null,
  radius: 25,
  notificationsEnabled: true,
  thresholds: DEFAULT_THRESHOLDS,
  theme: 'system',
  largeText: false,
  debug: false,
  widgetWatchId: null,
  tips: true,
  tipsSeen: [],
  caregiver: false,
  people: [],
  activePersonId: null,
};

const KEY = 'settings.v1';

/** Small settings, stored with @capacitor/preferences (SharedPreferences on Android). */
@Injectable({ providedIn: 'root' })
export class SettingsService {
  private readonly state = signal<AppSettings>(DEFAULT_SETTINGS);
  private loaded: Promise<void> | null = null;

  readonly settings = this.state.asReadonly();
  readonly location = computed(() => this.state().location);
  readonly radius = computed(() => this.state().radius);

  load(): Promise<void> {
    this.loaded ??= (async () => {
      try {
        const { value } = await Preferences.get({ key: KEY });
        if (value) this.state.set({ ...DEFAULT_SETTINGS, ...JSON.parse(value) });
      } catch {
        /* defaults */
      }
    })();
    return this.loaded;
  }

  async update(patch: Partial<AppSettings>): Promise<void> {
    this.state.update((s) => ({ ...s, ...patch }));
    await Preferences.set({ key: KEY, value: JSON.stringify(this.state()) });
  }

  async reset(): Promise<void> {
    this.state.set({ ...DEFAULT_SETTINGS, onboardingDone: true });
    await Preferences.set({ key: KEY, value: JSON.stringify(this.state()) });
  }
}
