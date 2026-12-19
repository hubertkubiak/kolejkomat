import { compareSnapshots, deltaDays, significantDrop } from './compare';

describe('significantDrop', () => {
  it('requires both percent and days thresholds (defaults 20% and 7 days)', () => {
    expect(significantDrop(45, 18)).toBe(true);
    expect(significantDrop(20, 14)).toBe(false); // 30% but only 6 days
    expect(significantDrop(100, 90)).toBe(false); // 10 days but only 10%
    expect(significantDrop(100, 80)).toBe(true);
  });

  it('ignores increases and unknown values', () => {
    expect(significantDrop(10, 30)).toBe(false);
    expect(significantDrop(null, 3)).toBe(false);
    expect(significantDrop(30, null)).toBe(false);
  });

  it('respects custom thresholds', () => {
    expect(significantDrop(20, 14, { percent: 10, days: 3 })).toBe(true);
  });
});

describe('compareSnapshots', () => {
  it('reports a drop', () => {
    expect(compareSnapshots({ days: 45, queueId: 'a', queueIds: ['a'] }, { days: 18, queueId: 'a' })).toBe('drop');
  });

  it('reports a new, shorter place even when the drop is small', () => {
    expect(compareSnapshots({ days: 20, queueId: 'a', queueIds: ['a', 'b'] }, { days: 18, queueId: 'c' })).toBe('new-place');
  });

  it('stays quiet without previous snapshot or real change', () => {
    expect(compareSnapshots(null, { days: 5, queueId: 'a' })).toBeNull();
    expect(compareSnapshots({ days: 20, queueId: 'a', queueIds: ['a'] }, { days: 19, queueId: 'a' })).toBeNull();
  });

  it('computes signed delta', () => {
    expect(deltaDays(45, 18)).toBe(-27);
    expect(deltaDays(undefined, 18)).toBeNull();
  });
});
