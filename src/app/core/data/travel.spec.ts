import { SAMPLE_QUEUE } from '../../../testing/fixtures';
import { mapQueue } from '../domain/mappers';
import { QueueResult } from '../domain/models';
import { parsePcus } from '../util/pcus';
import { daysLabel, townLabel, townOf, travelTradeoff, widenSuggestion } from './travel';

const NOW = new Date('2026-12-28T12:00:00').getTime();

function place(id: string, locality: string, km: number | null, days: number | null, situation = '2026-12-20'): QueueResult {
  const base = mapQueue({ ...SAMPLE_QUEUE, id, attributes: { ...SAMPLE_QUEUE.attributes, locality } });
  return { ...base, wait: days === null ? parsePcus('brak danych') : parsePcus(`${days} dni`), distanceKm: km, situationDate: situation };
}

describe('town of an NFZ locality', () => {
  it('drops city districts', () => {
    expect(townOf('WARSZAWA BIELANY')).toBe('warszawa');
    expect(townOf('WARSZAWA')).toBe('warszawa');
    expect(townOf('KRAKÓW-PODGÓRZE')).toBe('krakow');
    expect(townOf('ŁÓDŹ-BAŁUTY')).toBe('lodz');
    expect(townOf('NOWY DWÓR GDAŃSKI')).toBe('nowy dwor gdanski');
    expect(townLabel('WARSZAWA ŻOLIBORZ')).toBe('Warszawa');
    expect(townLabel('RADOM')).toBe('Radom');
  });
});

describe('Czy warto dojechać?', () => {
  it('stays quiet when the faster place is in another district of the same city', () => {
    const r = [place('near', 'WARSZAWA OCHOTA', 1, 30), place('district', 'WARSZAWA WOLA', 4, 0)];
    expect(travelTradeoff(r, NOW, 'WARSZAWA')).toBeNull();
    expect(travelTradeoff(r, NOW)).toBeNull(); // GPS: the town of the nearest place
  });

  it('compares the fastest place in town with the fastest in another town', () => {
    const t = travelTradeoff(
      [place('near', 'WARSZAWA OCHOTA', 1, 150), place('town', 'WARSZAWA WOLA', 4, 120), place('radom', 'RADOM', 95, 12)],
      NOW,
      'WARSZAWA',
    )!;
    expect(t.options.map((o) => o.item.id)).toEqual(['town', 'radom']);
    expect(t.homeLabel).toBe('Na miejscu – Warszawa');
    expect(t.options[1]).toMatchObject({ town: 'Radom', extraKm: 91, savedDays: 108 });
    expect(t.summary).toBe('Radom: jadąc 91 km dalej, dostaniesz się ok. 4 miesiące wcześniej.');
  });

  it('does not send you away when your town is already as fast', () => {
    expect(travelTradeoff([place('near', 'WARSZAWA OCHOTA', 1, 90), place('town', 'WARSZAWA WOLA', 4, 10), place('radom', 'RADOM', 95, 5)], NOW, 'WARSZAWA')).toBeNull();
  });

  it('adds a closer town that keeps most of the saving', () => {
    const t = travelTradeoff(
      [place('home', 'RADOM', 2, 120), place('mid', 'PIONKI', 20, 30), place('far', 'KIELCE', 70, 10)],
      NOW,
      'RADOM',
    )!;
    expect(t.options.map((o) => o.role)).toEqual(['home', 'middle', 'fastest']);
    expect(t.summary).toContain('Pionki: jadąc 18 km dalej');
  });

  it('uses the nearest place when the chosen town has none', () => {
    const t = travelTradeoff([place('a', 'WARSZAWA BIELANY', 12, 100), place('b', 'RADOM', 80, 20)], NOW, 'ŁOMIANKI')!;
    expect(t.homeLabel).toBe('Najbliżej');
    expect(t.options.map((o) => o.item.id)).toEqual(['a', 'b']);
  });

  it('stays quiet for a small saving and ignores outdated or unknown data', () => {
    expect(travelTradeoff([place('home', 'RADOM', 2, 20), place('far', 'KIELCE', 70, 12)], NOW, 'RADOM')).toBeNull(); // 8 days
    expect(
      travelTradeoff(
        [place('home', 'RADOM', 2, 120), place('old', 'KIELCE', 60, 1, '2026-09-01'), place('nodays', 'PIONKI', 20, null), place('nodist', 'SKARŻYSKO-KAMIENNA', null, 1)],
        NOW,
        'RADOM',
      ),
    ).toBeNull();
  });

  it('labels the saving in days or months', () => {
    expect(daysLabel(1)).toBe('ok. 1 dzień');
    expect(daysLabel(45)).toBe('ok. 45 dni');
    expect(daysLabel(108)).toBe('ok. 4 miesiące');
    expect(daysLabel(150)).toBe('ok. 5 miesięcy');
    expect(daysLabel(400)).toBe('ponad rok');
  });
});

describe('Poszukaj dalej', () => {
  it('offers larger radii when every fresh wait is long', () => {
    const r = [place('a', 'RADOM', 2, 240), place('b', 'RADOM', 3, 270)];
    expect(widenSuggestion(r, 25, NOW)).toEqual({ bestDays: 240, radii: [50, 100] });
    expect(widenSuggestion(r, 10, NOW)!.radii).toEqual([50, 100]);
    expect(widenSuggestion(r, 50, NOW)!.radii).toEqual([100]);
  });

  it('offers them when nothing was found', () => {
    expect(widenSuggestion([], 25, NOW)).toEqual({ bestDays: null, radii: [50, 100] });
  });

  it('stays quiet for a short wait, the widest km radius, a province or the whole country', () => {
    expect(widenSuggestion([place('a', 'RADOM', 2, 30)], 25, NOW)).toBeNull();
    expect(widenSuggestion([place('a', 'RADOM', 2, 240)], 100, NOW)).toBeNull();
    expect(widenSuggestion([place('a', 'RADOM', 2, 240)], 'province', NOW)).toBeNull();
    expect(widenSuggestion([], 'country', NOW)).toBeNull();
  });

  it('ignores outdated forecasts', () => {
    expect(widenSuggestion([place('a', 'RADOM', 2, 240), place('old', 'RADOM', 3, 5, '2026-09-01')], 25, NOW)!.bestDays).toBe(240);
    expect(widenSuggestion([place('old', 'RADOM', 3, 5, '2026-09-01')], 25, NOW)).toBeNull();
  });
});
