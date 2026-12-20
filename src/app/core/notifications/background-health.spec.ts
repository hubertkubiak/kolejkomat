import { BACKGROUND_LATE_AFTER_MS, backgroundHealth, BackgroundHealthInput } from './background-health';

const NOW = new Date(2026, 11, 20, 12).getTime();
const H = 3600 * 1000;
const base: BackgroundHealthInput = {
  native: true,
  notificationsEnabled: true,
  hasWatches: true,
  permission: 'granted',
  lastRunAt: NOW - 10 * H,
  expectedSince: NOW - 10 * 24 * H,
  now: NOW,
};

describe('backgroundHealth', () => {
  it('is idle when there is nothing to check', () => {
    expect(backgroundHealth({ ...base, native: false })).toBe('idle');
    expect(backgroundHealth({ ...base, hasWatches: false })).toBe('idle');
    expect(backgroundHealth({ ...base, notificationsEnabled: false })).toBe('idle');
  });

  it('reports blocked notifications first', () => {
    expect(backgroundHealth({ ...base, permission: 'denied' })).toBe('blocked');
    expect(backgroundHealth({ ...base, permission: 'prompt' })).toBe('blocked');
    expect(backgroundHealth({ ...base, permission: 'unknown' })).toBe('ok');
  });

  it('is ok after a recent run', () => {
    expect(backgroundHealth(base)).toBe('ok');
    expect(backgroundHealth({ ...base, lastRunAt: NOW - BACKGROUND_LATE_AFTER_MS })).toBe('ok');
  });

  it('waits for the first run before warning', () => {
    expect(backgroundHealth({ ...base, lastRunAt: null, expectedSince: NOW - 20 * H })).toBe('pending');
    // an old run but monitoring started recently (e.g. after an app update)
    expect(backgroundHealth({ ...base, lastRunAt: NOW - 5 * 24 * H, expectedSince: NOW - H })).toBe('pending');
  });

  it('warns when the task has not run for over two days', () => {
    expect(backgroundHealth({ ...base, lastRunAt: null })).toBe('late');
    expect(backgroundHealth({ ...base, lastRunAt: NOW - 3 * 24 * H })).toBe('late');
  });
});
