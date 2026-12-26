import { describe, expect, it } from 'vitest';

import {
  byDayPart,
  firstDay,
  isCovered,
  plannerDays,
  weeksOfHours,
} from './week-planner.utils';

/** An opening on a date at a clock time where the test runs */
const at = (date: number, hour: number, minute = 0, length = 60) => {
  const start = new Date(2026, 11, date, hour, minute); // 27 Dec is a Sunday
  return {
    wday: start.getDay(),
    minute_of_day: hour * 60 + minute,
    duration_minutes: length,
    next_start: start.toISOString(),
  };
};

describe('the week planner', () => {
  it('has the seven days, Sunday first, also those with nothing open', () => {
    const days = plannerDays([at(28, 15), at(28, 9), at(31, 18)], [at(31, 18)]);
    expect(days.map((day) => day.openings.length)).toEqual([
      0, 2, 0, 0, 1, 0, 0,
    ]);
    expect(days.map((day) => day.sample.getDay())).toEqual([
      0, 1, 2, 3, 4, 5, 6,
    ]);
    expect(days[4].picked).toHaveLength(1);
  });

  it('opens on a day with a time picked, else the first open one', () => {
    const open = [at(28, 15), at(31, 18)];
    expect(firstDay(plannerDays(open, []))).toBe(1);
    expect(firstDay(plannerDays(open, [open[1]]))).toBe(4);
    expect(firstDay(plannerDays([], []))).toBe(0);
  });

  it('splits a day into morning, afternoon and evening', () => {
    const parts = byDayPart([at(28, 11, 30), at(28, 12), at(28, 17)]);
    expect(parts.map((part) => part.part)).toEqual([
      'MORNING',
      'AFTERNOON',
      'EVENING',
    ]);
    expect(byDayPart([at(28, 20)]).map((part) => part.part)).toEqual([
      'EVENING',
    ]);
  });

  it('marks the starts inside a picked lesson, not the one after it', () => {
    const picked = [at(28, 15, 0, 90)];
    expect(isCovered(picked, at(28, 15))).toBe(false);
    expect(isCovered(picked, at(28, 16))).toBe(true);
    expect(isCovered(picked, at(28, 16, 30))).toBe(false);
    expect(isCovered(picked, at(28, 14, 30))).toBe(false);
  });

  it('says how many weeks the hours last', () => {
    expect(weeksOfHours(10, [])).toBeNull();
    expect(weeksOfHours(0, [at(28, 15)])).toBeNull();
    expect(weeksOfHours(10, [at(28, 15), at(31, 15, 0, 90)])).toBe(4);
    expect(weeksOfHours(1, [at(28, 15, 0, 240)])).toBe(1);
  });
});
