import { describe, expect, it } from 'vitest';
import { dayCount, quickWeeks } from './pause-days';

describe('dayCount', () => {
  it('counts the first and the last day', () => {
    expect(dayCount('2026-12-29', '2027-01-04')).toBe(7);
    expect(dayCount('2026-12-29', '2026-12-29')).toBe(1);
  });

  it('is not bent by a clock change', () => {
    expect(dayCount('2026-10-26', '2026-11-01')).toBe(7);
    expect(dayCount('2027-04-28', '2027-05-04')).toBe(7);
  });

  it('is 0 until both days are given', () => {
    expect(dayCount('', '2027-01-04')).toBe(0);
    expect(dayCount('2026-12-29', '')).toBe(0);
  });
});

describe('quickWeeks', () => {
  it('offers one week and two inside the limits', () => {
    expect(quickWeeks(7, 60)).toEqual([1, 2]);
    expect(quickWeeks(8, 60)).toEqual([2]);
    expect(quickWeeks(7, 10)).toEqual([1]);
  });
});
