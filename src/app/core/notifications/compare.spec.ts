import { compareSnapshots, deltaDays, nextReference, significantDrop } from './compare';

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

describe('reference wait', () => {
  it('moves down only when notified and follows increases', () => {
    expect(nextReference(90, 87, false)).toBe(90);
    expect(nextReference(90, 62, true)).toBe(62);
    expect(nextReference(30, 90, false)).toBe(90);
    expect(nextReference(null, 40, false)).toBe(40);
    expect(nextReference(40, null, false)).toBe(40);
  });

  it('adds up a slow drop that no single day passes', () => {
    let ref: number | null = 90;
    const notifiedAt: number[] = [];
    for (let days = 87; days >= 60; days -= 3) {
      const notified = significantDrop(ref, days);
      if (notified) notifiedAt.push(days);
      ref = nextReference(ref, days, notified);
    }
    expect(notifiedAt).toEqual([72]); // 90 → 72: 18 days and 20%
  });

  it('measures a drop against the reference, not the previous check', () => {
    const prev = { days: 70, queueId: 'a', queueIds: ['a'] };
    expect(compareSnapshots(prev, { days: 66, queueId: 'a' })).toBeNull();
    expect(compareSnapshots(prev, { days: 66, queueId: 'a' }, undefined, 90)).toBe('drop');
  });
});
