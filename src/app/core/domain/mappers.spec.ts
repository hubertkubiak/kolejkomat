import { QueueDto } from '../api/nfz-dto';
import { mapQueue, parseAgeRanges } from './mappers';

export const SAMPLE_QUEUE: QueueDto = {
  type: 'queue',
  id: 'q1',
  attributes: {
    case: 1,
    benefit: 'ODDZIAŁ KARDIOLOGICZNY',
    'many-places': 'Y',
    provider: 'SAMODZIELNY PUBLICZNY ZESPÓŁ ZAKŁADÓW OPIEKI ZDROWOTNEJ W OSTROWI MAZOWIECKIEJ',
    place: 'ODDZIAŁ KARDIOLOGICZNY',
    address: 'DUBOIS 68',
    locality: 'OSTRÓW MAZOWIECKA',
    county: 'OSTROWSKI',
    phone: '29 746 37 24',
    'information-phone': '29 746 37 22',
    'registration-phone': '29 746 37 24',
    'additional-phone': '',
    website: 'WWW.SZPITALOSTROWMAZ.PL',
    'benefits-for-children': 'Y',
    'age-range': '---,---,---,16-18',
    toilet: 'Y',
    ramp: 'Y',
    'car-park': '',
    elevator: 'N',
    'type-building': 2,
    'public-transport-lines': '4;7',
    latitude: null,
    longitude: null,
    statistics: { 'provider-data': { awaiting: 230, removed: 85, 'average-period': 34, update: '2026-11' }, 'computed-data': null },
    dates: { applicable: true, pcus: '11 dni', 'date-situation-as-at': '2026-12-02' },
  },
};

describe('mapQueue', () => {
  const q = mapQueue(SAMPLE_QUEUE);

  it('maps names and address', () => {
    expect(q.benefitLabel).toBe('Oddział kardiologiczny');
    expect(q.addressLabel).toBe('Dubois 68, Ostrów Mazowiecka');
  });

  it('orders and de-duplicates phones (registration first)', () => {
    expect(q.phones.map((p) => p.kind)).toEqual(['registration', 'information']);
    expect(q.primaryPhone?.display).toBe('+48 29 746 37 24');
    expect(q.primaryPhone?.href).toBe('tel:+48297463724');
  });

  it('treats empty amenity as unknown, not "no"', () => {
    expect(q.amenities.carPark).toBeNull();
    expect(q.amenities.elevator).toBe(false);
    expect(q.amenities.toilet).toBe(true);
  });

  it('maps wait, stats, children, transport and coordinates', () => {
    expect(q.wait.days).toBe(11);
    expect(q.situationDate).toBe('2026-12-02');
    expect(q.stats).toEqual({ awaiting: 230, removed: 85, averagePeriod: 34, update: '2026-11' });
    expect(q.children).toEqual({ accepts: true, ageRanges: ['16–18'] });
    expect(q.transport).toBe('4, 7');
    expect(q.coords).toBeNull();
    expect(q.manyPlaces).toBe(true);
  });

  it('parses age ranges', () => {
    expect(parseAgeRanges('0-3,4-9,---,---')).toEqual(['0–3', '4–9']);
    expect(parseAgeRanges(null)).toEqual([]);
  });
});
