import { describe, expect, it } from 'vitest';

import { timeAgo } from './time-ago';

const now = new Date('2026-12-29T12:00:00Z');
const ago = (iso: string, locale = 'en') => timeAgo(iso, locale, now);

describe('timeAgo', () => {
  it('says how long ago, in one unit', () => {
    expect(ago('2026-12-29T11:59:40Z')).toBe('now');
    expect(ago('2026-12-29T11:55:00Z')).toBe('5 minutes ago');
    expect(ago('2026-12-29T09:10:00Z')).toBe('2 hours ago');
    expect(ago('2026-12-28T11:00:00Z')).toBe('yesterday');
    expect(ago('2026-12-29T11:55:00Z', 'ar')).toContain('دقائق');
  });

  it('gives the day itself past a week, and a clock ahead is "now"', () => {
    expect(ago('2026-12-10T12:00:00Z')).toContain('10');
    expect(ago('2026-12-29T12:00:30Z')).toBe('now');
  });
});
