import { REVIEW_MAX_ASKS, shouldAskForReview } from './review.service';

const DAY = 24 * 3600 * 1000;
const NOW = new Date(2026, 11, 20).getTime();

describe('shouldAskForReview', () => {
  it('waits a few days after the first use', () => {
    expect(shouldAskForReview(NOW - DAY, [], NOW)).toBe(false);
    expect(shouldAskForReview(NOW - 3 * DAY, [], NOW)).toBe(true);
  });

  it('spaces the asks and stops after a few', () => {
    expect(shouldAskForReview(NOW - 200 * DAY, [NOW - 30 * DAY], NOW)).toBe(false);
    expect(shouldAskForReview(NOW - 200 * DAY, [NOW - 100 * DAY], NOW)).toBe(true);
    const many = Array.from({ length: REVIEW_MAX_ASKS }, (_, i) => NOW - (400 + i * 100) * DAY);
    expect(shouldAskForReview(NOW - 900 * DAY, many, NOW)).toBe(false);
  });
});
