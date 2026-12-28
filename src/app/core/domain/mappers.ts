import { QueueAttributesDto, QueueDto, YesNo } from '../api/nfz-dto';
import { isInPoland } from '../geo/geo';
import { formatAddress, formatPhone, prettifyName, sentenceCase, telHref } from '../util/format';
import { parsePcus } from '../util/pcus';
import { Phone, PhoneKind, QueueItem, Tri } from './models';

export function yesNo(v: YesNo | undefined): Tri {
  if (v === 'Y') return true;
  if (v === 'N') return false;
  return null;
}

const PHONE_ORDER: { key: keyof QueueAttributesDto; kind: PhoneKind; label: string }[] = [
  { key: 'registration-phone', kind: 'registration', label: 'Rejestracja' },
  { key: 'information-phone', kind: 'information', label: 'Informacja' },
  { key: 'phone', kind: 'main', label: 'Telefon' },
  { key: 'additional-phone', kind: 'additional', label: 'Inny' },
];

export function mapPhones(a: Partial<QueueAttributesDto>): Phone[] {
  const seen = new Set<string>();
  const phones: Phone[] = [];
  for (const { key, kind, label } of PHONE_ORDER) {
    const raw = (a[key] as string | null | undefined)?.trim();
    if (!raw) continue;
    const href = telHref(raw);
    if (seen.has(href)) continue;
    seen.add(href);
    phones.push({ kind, label, display: formatPhone(raw), href });
  }
  return phones;
}

/** "---,---,---,16-18" -> ["16–18"] */
export function parseAgeRanges(v: string | null | undefined): string[] {
  if (!v) return [];
  return v
    .split(',')
    .map((s) => s.trim())
    .filter((s) => s && !/^-+$/.test(s))
    .map((s) => s.replace('-', '–'));
}

export function mapQueue(dto: Pick<QueueDto, 'id'> & { attributes: Partial<QueueAttributesDto> }, fallback?: Partial<QueueAttributesDto>): QueueItem {
  const a: Partial<QueueAttributesDto> = { ...fallback, ...dto.attributes };
  const phones = mapPhones(a);
  const stats = a.statistics?.['provider-data'] ?? null;
  const lat = a.latitude;
  const lng = a.longitude;
  const coords = typeof lat === 'number' && typeof lng === 'number' ? { lat, lng } : null;
  const benefit = a.benefit ?? '';
  const provider = a.provider ?? '';
  const place = a.place ?? '';
  const tb = a['type-building'];
  return {
    id: dto.id,
    case: a.case === 2 ? 2 : 1,
    benefit,
    benefitLabel: sentenceCase(benefit),
    provider,
    providerLabel: prettifyName(provider),
    place,
    placeLabel: prettifyName(place),
    address: a.address ?? '',
    locality: a.locality ?? '',
    county: a.county ?? '',
    addressLabel: formatAddress(a.address, a.locality),
    phones,
    primaryPhone: phones[0] ?? null,
    website: a.website?.trim() || null,
    wait: parsePcus(a.dates?.pcus, a.dates?.applicable ?? true),
    situationDate: a.dates?.['date-situation-as-at'] ?? null,
    stats: stats
      ? {
          awaiting: stats.awaiting ?? null,
          removed: stats.removed ?? null,
          averagePeriod: stats['average-period'] ?? null,
          update: stats.update ?? null,
        }
      : null,
    coords: isInPoland(coords) ? coords : null,
    amenities: {
      elevator: yesNo(a.elevator),
      ramp: yesNo(a.ramp),
      carPark: yesNo(a['car-park']),
      toilet: yesNo(a.toilet),
      wheelchairs: yesNo(a.wheelchairs),
      automaticDoor: yesNo(a['automatic-door']),
      ac: yesNo(a.ac),
      corridors: yesNo(a.corridors),
    },
    buildingType: tb === 1 || tb === 2 ? tb : null,
    transport: a['public-transport-lines']?.trim() ? a['public-transport-lines'].split(';').map((s) => s.trim()).filter(Boolean).join(', ') : null,
    children: { accepts: yesNo(a['benefits-for-children']), ageRanges: parseAgeRanges(a['age-range']) },
    manyPlaces: a['many-places'] === 'Y',
    anesthesia: yesNo(a.anesthesia),
    inCer: a['queue-in-cer'] === 'Y',
  };
}

/** A display name: the provider, plus the place if it adds information. */
export function displayName(q: Pick<QueueItem, 'providerLabel' | 'placeLabel'>): string {
  return q.providerLabel || q.placeLabel;
}
