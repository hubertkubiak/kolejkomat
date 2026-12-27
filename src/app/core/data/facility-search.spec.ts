import { SAMPLE_QUEUE } from '../../../testing/fixtures';
import { mapQueue } from '../domain/mappers';
import { QueueResult } from '../domain/models';
import { parsePcus } from '../util/pcus';
import { cleanFacilityTerm, filterFacilityQueues, groupFacilities, hasPolishChars, needsDiacriticsHint } from './facility-search';

function queue(id: string, provider: string, benefit: string, place: string, pcus: string, locality = 'WARSZAWA'): QueueResult {
  const base = mapQueue({ ...SAMPLE_QUEUE, id, attributes: { ...SAMPLE_QUEUE.attributes, provider, benefit, place, locality } });
  return { ...base, wait: parsePcus(pcus), situationDate: null, distanceKm: null };
}

const BIELANY = 'SZPITAL BIELAŃSKI IM.KS.JERZEGO POPIEŁUSZKI SPZOZ';
const items = [
  queue('a', BIELANY, 'PORADNIA NEUROLOGICZNA', 'PRZYCHODNIA PRZYSZPITALNA PORADNIA NEUROLOGICZNA', 'P30D'),
  queue('b', BIELANY, 'ŚWIADCZENIA Z ZAKRESU ORTOPEDII I TRAUMATOLOGII NARZĄDU RUCHU', 'PORADNIA CHIRURGII URAZOWO-ORTOPEDYCZNEJ', 'P5D'),
  queue('c', BIELANY, 'ŚWIADCZENIA Z ZAKRESU OKULISTYKI', 'PORADNIA OKULISTYCZNA', 'P90D'),
  queue('d', 'SZPITAL BIELAWA SP. Z O.O.', 'PORADNIA NEUROLOGICZNA', 'PORADNIA NEUROLOGICZNA', 'P12D', 'BIELAWA'),
];

describe('facility search term', () => {
  it('collapses whitespace and caps length', () => {
    expect(cleanFacilityTerm('  Szpital   Bielański ')).toBe('Szpital Bielański');
    expect(cleanFacilityTerm('x'.repeat(150))).toHaveLength(100);
  });

  it('suggests Polish letters only when nothing was found without them', () => {
    expect(hasPolishChars('Bielański')).toBe(true);
    expect(needsDiacriticsHint('bielanski', 0)).toBe(true);
    expect(needsDiacriticsHint('bielański', 0)).toBe(false);
    expect(needsDiacriticsHint('bielanski', 3)).toBe(false);
    expect(needsDiacriticsHint('MRI', 0)).toBe(false); // no letter that could take a diacritic
  });
});

describe('facility grouping', () => {
  it('groups by provider, bigger first, queues fastest first', () => {
    const groups = groupFacilities(items);
    expect(groups.map((g) => g.queues.length)).toEqual([3, 1]);
    expect(groups[0].queues.map((q) => q.id)).toEqual(['b', 'a', 'c']);
    expect(groups[0].localityLabel).toBe('Warszawa');
    expect(groups[1].localityLabel).toBe('Bielawa');
  });

  it('names the most frequent town and counts the others', () => {
    const chain = [
      queue('x', 'MEDICOVER', 'PORADNIA KARDIOLOGICZNA', 'P', 'P1D', 'KRAKÓW'),
      queue('y', 'MEDICOVER', 'PORADNIA KARDIOLOGICZNA', 'P', 'P1D', 'WARSZAWA'),
      queue('z', 'MEDICOVER', 'PORADNIA NEUROLOGICZNA', 'P', 'P1D', 'WARSZAWA'),
    ];
    expect(groupFacilities(chain)[0].localityLabel).toBe('Warszawa i 1 inna');
  });
});

describe('filtering queues of one facility', () => {
  const [group] = groupFacilities(items);

  it('returns everything for an empty filter', () => {
    expect(filterFacilityQueues(group.queues, '  ')).toHaveLength(3);
  });

  it('matches words of benefit or place names, without diacritics', () => {
    expect(filterFacilityQueues(group.queues, 'neurolog').map((q) => q.id)).toEqual(['a']);
    expect(filterFacilityQueues(group.queues, 'ortoped').map((q) => q.id)).toEqual(['b']);
    expect(filterFacilityQueues(group.queues, 'swiadczenia okulist').map((q) => q.id)).toEqual(['c']);
  });

  it('matches benefits the search engine resolved the term to', () => {
    const resolved = new Set(['ŚWIADCZENIA Z ZAKRESU OKULISTYKI']);
    expect(filterFacilityQueues(group.queues, 'lekarz od oczu', resolved).map((q) => q.id)).toEqual(['c']);
  });
});
