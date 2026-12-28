import { SAMPLE_QUEUE } from '../../../testing/fixtures';
import { mapQueue } from '../domain/mappers';
import { QueueResult } from '../domain/models';
import { parsePcus } from '../util/pcus';
import { daysLabel, travelTradeoff } from './travel';

const NOW = new Date('2026-12-28T12:00:00').getTime();

function place(id: string, km: number | null, days: number | null, situation = '2026-12-20'): QueueResult {
  const base = mapQueue({ ...SAMPLE_QUEUE, id });
  return { ...base, wait: days === null ? parsePcus('brak danych') : parsePcus(`${days} dni`), distanceKm: km, situationDate: situation };
}

describe('Czy warto dojechać?', () => {
  it('compares the nearest place with the fastest one', () => {
    const t = travelTradeoff([place('near', 2, 120), place('far', 45, 12), place('other', 10, 110)], NOW)!;
    expect(t.options.map((o) => o.role)).toEqual(['nearest', 'fastest']);
    expect(t.options[1]).toMatchObject({ extraKm: 43, savedDays: 108 });
    expect(t.summary).toBe('Jadąc 43 km dalej, dostaniesz się ok. 4 miesiące wcześniej.');
  });

  it('adds a place in between that keeps most of the saving for a shorter trip', () => {
    const t = travelTradeoff([place('near', 2, 120), place('mid', 15, 30), place('far', 60, 10)], NOW)!;
    expect(t.options.map((o) => o.item.id)).toEqual(['near', 'mid', 'far']);
    expect(t.summary).toContain('13 km dalej');
  });

  it('stays quiet when the nearest place is fast enough', () => {
    expect(travelTradeoff([place('near', 2, 10), place('far', 40, 3)], NOW)).toBeNull(); // 7 days only
    expect(travelTradeoff([place('near', 2, 12), place('far', 40, 30)], NOW)).toBeNull(); // nearest is fastest
    expect(travelTradeoff([place('near', 2, 200), place('far', 40, 180)], NOW)).toBeNull(); // 10% only
  });

  it('ignores places without distance, without forecast or with outdated data', () => {
    const t = travelTradeoff(
      [place('near', 2, 120), place('nodist', null, 1), place('nodays', 5, null), place('old', 8, 2, '2026-09-01'), place('far', 30, 20)],
      NOW,
    )!;
    expect(t.options.map((o) => o.item.id)).toEqual(['near', 'far']);
  });

  it('labels the saving in days or months', () => {
    expect(daysLabel(1)).toBe('ok. 1 dzień');
    expect(daysLabel(45)).toBe('ok. 45 dni');
    expect(daysLabel(108)).toBe('ok. 4 miesiące');
    expect(daysLabel(150)).toBe('ok. 5 miesięcy');
    expect(daysLabel(400)).toBe('ponad rok');
  });
});
