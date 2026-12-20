import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  buildSwapPattern,
  groupByLocalDay,
  overlaps,
  swapChoices,
} from './weekly-swap';

const entry = (wday: number, minute: number, duration = 60) => ({
  wday,
  minute_of_day: minute,
  duration_minutes: duration,
});

describe('swapping weekly times one at a time', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    // A Wednesday in December: Cairo is UTC+2
    vi.setSystemTime(new Date('2026-12-16T10:00:00Z'));
  });
  afterEach(() => vi.useRealTimers());

  it('sees overlaps inside a day and across the end of the week', () => {
    expect(overlaps(entry(1, 600), entry(1, 630))).toBe(true);
    expect(overlaps(entry(1, 630), entry(1, 600))).toBe(true);
    expect(overlaps(entry(1, 600), entry(1, 660))).toBe(false);
    expect(overlaps(entry(1, 600), entry(1, 600, 30))).toBe(true);
    // Saturday 23:30 for 60 min runs into Sunday 0:00
    expect(overlaps(entry(6, 1410), entry(0, 0, 30))).toBe(true);
    expect(overlaps(entry(0, 0, 30), entry(6, 1410))).toBe(true);
    expect(overlaps(entry(6, 1380), entry(0, 0))).toBe(false);
  });

  it('keeps every time it was not told to swap, so the hours stay the same', () => {
    const current = [entry(1, 600), entry(2, 780), entry(4, 900, 90)];
    expect(buildSwapPattern(current, {})).toEqual(current);
    expect(buildSwapPattern(current, { 1: entry(3, 960) })).toEqual([
      entry(1, 600),
      entry(3, 960),
      entry(4, 900, 90),
    ]);
  });

  it('offers open times of the same length, clear of the times kept', () => {
    const current = [entry(1, 600), entry(2, 780)];
    const openings = [
      entry(1, 600), // a current time
      entry(2, 780), // the row's own current time
      entry(1, 630), // overlaps Monday's kept time
      entry(3, 960, 90), // another length
      entry(3, 960),
      entry(4, 1080),
    ];
    expect(swapChoices(openings, current, {}, 1)).toEqual([
      entry(3, 960),
      entry(4, 1080),
    ]);
    // Monday's time already swapped to Wednesday 16:00: that is kept now
    expect(swapChoices(openings, current, { 0: entry(3, 960) }, 1)).toEqual([
      entry(1, 630),
      entry(4, 1080),
    ]);
    expect(swapChoices(openings, current, {}, 5)).toEqual([]);
  });

  it("groups by the viewer's day, Saturday first, earliest first", () => {
    const days = groupByLocalDay(
      [
        entry(1, 900),
        entry(6, 600),
        entry(1, 300),
        // Saturday 23:00 UTC is Sunday 1:00 AM in Cairo
        entry(6, 1380),
        entry(5, 600),
      ],
      'Africa/Cairo',
    );
    expect(days.map((day) => day.weekday)).toEqual([6, 0, 1, 5]);
    expect(days[2].items).toEqual([entry(1, 300), entry(1, 900)]);
    expect(days[1].items).toEqual([entry(6, 1380)]);
  });
});
