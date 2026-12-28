import { LatLng } from '../geo/geo';
import { WaitEstimate } from '../util/pcus';

export type AmenityKey = 'elevator' | 'ramp' | 'carPark' | 'toilet' | 'wheelchairs' | 'automaticDoor' | 'ac' | 'corridors';

/** true = yes, false = no, null = no information (empty field in the API). */
export type Tri = boolean | null;

export type PhoneKind = 'registration' | 'information' | 'main' | 'additional';

export interface Phone {
  kind: PhoneKind;
  label: string;
  /** Pretty "+48 22 880 90 80" */
  display: string;
  href: string;
}

export interface QueueStats {
  awaiting: number | null;
  removed: number | null;
  averagePeriod: number | null;
  /** "2026-11" */
  update: string | null;
}

/** One queue = one benefit at one place of one provider. */
export interface QueueItem {
  id: string;
  case: 1 | 2;
  benefit: string;
  benefitLabel: string;
  provider: string;
  providerLabel: string;
  place: string;
  placeLabel: string;
  address: string;
  locality: string;
  county: string;
  addressLabel: string;
  phones: Phone[];
  /** First non-empty number in spec order: registration → information → main → additional. */
  primaryPhone: Phone | null;
  website: string | null;
  wait: WaitEstimate;
  /** "2026-12-10" */
  situationDate: string | null;
  stats: QueueStats | null;
  coords: LatLng | null;
  amenities: Record<AmenityKey, Tri>;
  buildingType: 1 | 2 | null;
  transport: string | null;
  children: { accepts: Tri; ageRanges: string[] };
  manyPlaces: boolean;
  anesthesia: Tri;
  /** Bookings through Centralna e-Rejestracja (IKP / mojeIKP), see core/data/cer.ts. */
  inCer: boolean;
}

/** A queue with distance computed for the current search. */
export interface QueueResult extends QueueItem {
  distanceKm: number | null;
  /** Coordinates guessed from the locality only (less precise). */
  approxLocation?: boolean;
}

export type RadiusOption = 10 | 25 | 50 | 100 | 'province' | 'country';

export interface UserLocation {
  /** Display name, e.g. "Warszawa" */
  name: string;
  coords: LatLng | null;
  provinceCode: string | null;
  /** Raw NFZ locality name, e.g. "WARSZAWA" */
  nfzLocality?: string;
  source: 'gps' | 'manual';
}

export type ChildAge = '0_3' | '4_9' | '10_15' | '16_18';

export const CHILD_AGE_LABELS: Record<ChildAge, string> = {
  '0_3': '0–3 lata',
  '4_9': '4–9 lat',
  '10_15': '10–15 lat',
  '16_18': '16–18 lat',
};

/** What the user is looking for — a friendly entry resolved to one or more NFZ benefits. */
export interface BenefitTarget {
  label: string;
  benefits: string[];
  kidsBenefits?: string[];
  icon?: string;
  /** id of the synonym entry, or "nfz:<NAME>" for raw dictionary entries */
  key: string;
}

export interface SearchQuery {
  target: BenefitTarget;
  location: UserLocation | null;
  radius: RadiusOption;
  urgent: boolean;
  child: ChildAge | null;
  /** Caregiver mode: the person this search is for; absent = the user. */
  forWhom?: PersonRef | null;
}

/** A close person the user searches for ("Mama"), with where they live. */
export interface Person {
  id: string;
  name: string;
  location: UserLocation | null;
  radius: RadiusOption;
}

/** What a watch, appointment or search keeps of a person. */
export interface PersonRef {
  id: string;
  name: string;
}

export interface ResultFilters {
  maxDays: number | null;
  amenities: AmenityKey[];
  phoneOnly: boolean;
}

export type SortMode = 'fastest' | 'nearest' | 'fewest';

export const AMENITY_LABELS: Record<AmenityKey, string> = {
  elevator: 'Winda',
  ramp: 'Podjazd',
  carPark: 'Parking',
  toilet: 'Toaleta dla niepełnosprawnych',
  wheelchairs: 'Wózki inwalidzkie',
  automaticDoor: 'Automatyczne drzwi',
  ac: 'Klimatyzacja',
  corridors: 'Szerokie korytarze',
};

export const AMENITY_ICONS: Record<AmenityKey, string> = {
  elevator: 'swap-vertical-outline',
  ramp: 'trending-up-outline',
  carPark: 'car-outline',
  toilet: 'water-outline',
  wheelchairs: 'accessibility-outline',
  automaticDoor: 'enter-outline',
  ac: 'snow-outline',
  corridors: 'resize-outline',
};
