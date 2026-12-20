import provinces from '../../../../public/assets/provinces.json';
import { SAMPLE_QUEUE } from '../../../testing/fixtures';
import { mapQueue } from '../domain/mappers';
import { QueueResult, SearchQuery } from '../domain/models';
import { Province } from '../geo/geo';
import { parsePcus } from '../util/pcus';
import { applyRadius, bestResult, effectiveBenefits, filterResults, pageBudget, planRequests, provincesFor, sortResults, withDistance } from './results';
import { daysUntil } from './appointments.repository';

const P = provinces as Province[];
const WARSAW = { lat: 52.2297, lng: 21.0122 };

function result(id: string, pcus: string, distanceKm: number | null, awaiting: number | null = null): QueueResult {
  const base = mapQueue({ ...SAMPLE_QUEUE, id });
  return { ...base, wait: parsePcus(pcus), distanceKm, stats: awaiting === null ? null : { awaiting, removed: 1, averagePeriod: 1, update: null } };
}

const query = (over: Partial<SearchQuery> = {}): SearchQuery => ({
  target: { key: 'dermatolog', label: 'Dermatolog', benefits: ['PORADNIA DERMATOLOGICZNA'], kidsBenefits: ['PORADNIA DERMATOLOGICZNA DLA DZIECI'] },
  location: { name: 'Warszawa', coords: WARSAW, provinceCode: '07', source: 'manual' },
  radius: 25,
  urgent: false,
  child: null,
  ...over,
});

describe('request planning', () => {
  it('swaps in kids benefits', () => {
    expect(effectiveBenefits(query({ child: '4_9' }))).toEqual(['PORADNIA DERMATOLOGICZNA DLA DZIECI']);
    expect(effectiveBenefits(query())).toEqual(['PORADNIA DERMATOLOGICZNA']);
  });

  it('chooses provinces by radius', () => {
    expect(provincesFor(query({ radius: 10 }), P)).toEqual(['07']);
    expect(provincesFor(query(), P)[0]).toBe('07'); // bbox of łódzkie reaches ~24 km from Warsaw
    expect(provincesFor(query({ radius: 'country' }), P)).toEqual([null]);
    expect(provincesFor(query({ radius: 'province' }), P)).toEqual(['07']);
    expect(provincesFor(query({ location: null }), P)).toEqual([null]);
    expect(provincesFor(query({ radius: 100 }), P).length).toBeGreaterThan(1);
  });

  it('plans benefits × provinces and budget', () => {
    const plan = planRequests(query({ target: { key: 'x', label: 'x', benefits: ['A', 'B'] }, radius: 100 }), P);
    expect(plan.length).toBe(2 * provincesFor(query({ radius: 100 }), P).length);
    expect(pageBudget(3)).toBe(8);
    expect(pageBudget(12)).toBe(12);
  });
});

describe('results processing', () => {
  it('computes distance from coordinates', () => {
    const r = withDistance(mapQueue(SAMPLE_QUEUE), WARSAW, { lat: 52.4, lng: 21.0 });
    expect(r.distanceKm).toBeGreaterThan(15);
    expect(r.distanceKm).toBeLessThan(25);
    expect(withDistance(mapQueue(SAMPLE_QUEUE), WARSAW, null).distanceKm).toBeNull();
  });

  it('drops results outside radius but keeps unknown distance', () => {
    const list = [result('a', '5 dni', 10), result('b', '5 dni', 40), result('c', '5 dni', null)];
    expect(applyRadius(list, 25, true).map((r) => r.id)).toEqual(['a', 'c']);
    expect(applyRadius(list, 'province', true).length).toBe(3);
  });

  it('sorts fastest by default, unreadable PCUS and unknown distance last (acceptance)', () => {
    const list = [result('a', 'brak', 3), result('b', '30 dni', 3), result('c', '2 dni', null), result('d', '5 dni', 8)];
    expect(sortResults(list, 'fastest', true).map((r) => r.id)).toEqual(['d', 'b', 'a', 'c']);
    expect(sortResults(list, 'fastest', false).map((r) => r.id)).toEqual(['c', 'd', 'b', 'a']);
  });

  it('puts outdated forecasts after fresh ones in the fastest order only', () => {
    const now = new Date(2026, 11, 20).getTime();
    const dated = (id: string, pcus: string, date: string, km: number) => ({ ...result(id, pcus, km), situationDate: date });
    const list = [dated('old', '2 dni', '2026-09-01', 1), dated('fresh', '40 dni', '2026-12-10', 5), dated('fresh2', '10 dni', '2026-12-01', 9)];
    expect(sortResults(list, 'fastest', true, now).map((r) => r.id)).toEqual(['fresh2', 'fresh', 'old']);
    expect(sortResults(list, 'nearest', true, now).map((r) => r.id)).toEqual(['old', 'fresh', 'fresh2']);
    expect(bestResult(list, now)?.id).toBe('fresh2');
    expect(bestResult([list[0]], now)?.id).toBe('old');
  });

  it('sorts by distance and by fewest awaiting', () => {
    const list = [result('a', '5 dni', 9, 300), result('b', '9 dni', 2, null), result('c', '1 dzień', null, 20)];
    expect(sortResults(list, 'nearest', true).map((r) => r.id)).toEqual(['b', 'a', 'c']);
    expect(sortResults(list, 'fewest', false).map((r) => r.id)).toEqual(['c', 'a', 'b']);
  });

  it('filters by max days, phone and amenities', () => {
    const list = [result('a', '5 dni', 1), result('b', '50 dni', 1)];
    expect(filterResults(list, { maxDays: 30, amenities: [], phoneOnly: false }).map((r) => r.id)).toEqual(['a']);
    expect(filterResults(list, { maxDays: null, amenities: ['toilet'], phoneOnly: true }).length).toBe(2);
    expect(filterResults(list, { maxDays: null, amenities: ['elevator'], phoneOnly: false }).length).toBe(0);
  });

  it('finds the best result', () => {
    expect(bestResult([result('a', '9 dni', 1), result('b', '3 dni', 1), result('c', '?', 1)])?.id).toBe('b');
    expect(bestResult([])).toBeNull();
  });

  it('counts days until an appointment', () => {
    expect(daysUntil('2026-12-20', new Date(2026, 11, 19))).toBe(1);
    expect(daysUntil('2026-12-19', new Date(2026, 11, 19))).toBe(0);
  });
});
