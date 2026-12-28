import { HISTORY_MAX, addHistoryPoint, mergeHistory, trendOf } from './history';

const DAY = 24 * 60 * 60 * 1000;
const NOW = new Date('2026-12-28T12:00:00').getTime();
const day = (n: number, hour = 12) => new Date('2026-12-28T00:00:00').getTime() - n * DAY + hour * 60 * 60 * 1000;

describe('queue history', () => {
  it('keeps one point per day, the latest, in time order', () => {
    let h = addHistoryPoint([], { at: day(2), days: 40 });
    h = addHistoryPoint(h, { at: day(1, 8), days: 38 });
    h = addHistoryPoint(h, { at: day(1, 20), days: 35 });
    expect(h.map((p) => p.days)).toEqual([40, 35]);
  });

  it('caps the history', () => {
    let h: { at: number; days: number | null }[] = [];
    for (let i = 120; i >= 0; i--) h = addHistoryPoint(h, { at: day(i), days: i });
    expect(h).toHaveLength(HISTORY_MAX);
    expect(h[h.length - 1].days).toBe(0);
  });

  it('merges the app and background histories without duplicates', () => {
    const app = [{ at: day(5), days: 50 }, { at: day(1, 9), days: 41 }];
    const bg = [{ at: day(3), days: 45 }, { at: day(1, 18), days: 40 }];
    expect(mergeHistory(app, bg).map((p) => p.days)).toEqual([50, 45, 40]);
    expect(mergeHistory(undefined, bg)).toHaveLength(2);
  });
});

describe('trend', () => {
  it('describes a shorter wait over the last weeks', () => {
    const t = trendOf([{ at: day(20), days: 90 }, { at: day(10), days: 80 }, { at: day(0), days: 62 }], NOW)!;
    expect(t.direction).toBe('down');
    expect(t.deltaDays).toBe(-28);
    expect(t.label).toBe('Od 3 tygodni krócej o 28 dni');
  });

  it('treats small wobbles as no change and longer waits as up', () => {
    expect(trendOf([{ at: day(6), days: 30 }, { at: day(0), days: 32 }], NOW)!.label).toBe('Od 6 dni bez większych zmian');
    expect(trendOf([{ at: day(30), days: 20 }, { at: day(0), days: 40 }], NOW)!.label).toBe('Od miesiąca dłużej o 20 dni');
  });

  it('looks only at the window and needs two known points two days apart', () => {
    expect(trendOf([{ at: day(60), days: 200 }, { at: day(0), days: 20 }], NOW)).toBeNull();
    expect(trendOf([{ at: day(1), days: 20 }, { at: day(0), days: 10 }], NOW)).toBeNull();
    expect(trendOf([{ at: day(9), days: null }, { at: day(0), days: 10 }], NOW)).toBeNull();
    expect(trendOf(undefined, NOW)).toBeNull();
  });
});
