import { ageLabel, dataAgeDays, isStale, STALE_AFTER_DAYS } from './freshness';

const NOW = new Date(2026, 11, 20, 15, 30).getTime();

describe('forecast freshness', () => {
  it('counts whole days since the forecast date', () => {
    expect(dataAgeDays('2026-12-20', NOW)).toBe(0);
    expect(dataAgeDays('2026-12-09', NOW)).toBe(11);
    expect(dataAgeDays('2026-11-03T00:00:00', NOW)).toBe(47);
    expect(dataAgeDays(null, NOW)).toBeNull();
    expect(dataAgeDays('wrong', NOW)).toBeNull();
    expect(dataAgeDays('2026-12-25', NOW)).toBe(0);
  });

  it('flags forecasts older than the limit', () => {
    expect(STALE_AFTER_DAYS).toBe(30);
    expect(isStale('2026-11-20', NOW)).toBe(false); // exactly 30 days
    expect(isStale('2026-11-19', NOW)).toBe(true);
    expect(isStale(null, NOW)).toBe(false);
  });

  it('describes the age in words', () => {
    expect(ageLabel(47)).toBe('47 dni');
    expect(ageLabel(65)).toBe('2 miesięcy');
    expect(ageLabel(200)).toBe('6 miesięcy');
    expect(ageLabel(400)).toBe('ponad roku');
  });
});
