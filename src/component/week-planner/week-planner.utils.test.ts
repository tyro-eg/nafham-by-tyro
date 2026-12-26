import { describe, expect, it } from 'vitest';

import {
  commonLength,
  commonStart,
  isClosest,
  isInside,
  lengthForAll,
  moveAll,
  moveTo,
  pickForDays,
  plannerDays,
  sharedLength,
  sharedStart,
  spreadDays,
  startOf,
  startTimes,
  stillOpen,
  tapTime,
  usualStart,
  weekdayOf,
  weeksOfHours,
} from './week-planner.utils';
import {
  openingsOverlap,
  type TutorOpening,
} from '../../modules/buy/pick-times';

/** An opening on a weekday (0 = Sunday) at a clock time where the test runs */
const at = (day: number, hour: number, longest = 120, length = 60) => {
  const start = new Date(2026, 11, 27 + day, 0, hour * 60); // 27 Dec: a Sunday
  return {
    wday: start.getDay(),
    minute_of_day: hour * 60,
    duration_minutes: length,
    max_minutes: longest,
    next_start: start.toISOString(),
  };
};
const said = (picked: TutorOpening[]) =>
  picked.map((t) => [weekdayOf(t), startOf(t) / 60, t.duration_minutes]);

describe('the week planner', () => {
  it('has the seven days, Sunday first, also those with nothing open', () => {
    const days = plannerDays([at(1, 15), at(1, 9), at(4, 18)]);
    expect(days.map((day) => day.openings.length)).toEqual([
      0, 2, 0, 0, 1, 0, 0,
    ]);
    expect(days.map((day) => day.sample.getDay())).toEqual([
      0, 1, 2, 3, 4, 5, 6,
    ]);
  });

  it('lists the times of the chosen days, and on how many each is open', () => {
    const open = [at(0, 9), at(0, 16), at(2, 16), at(2, 17), at(3, 20)];
    const parts = startTimes(open, [0, 2]);
    expect(
      parts.map((p) => [p.part, p.starts.map((s) => [s.minutes / 60, s.days])]),
    ).toEqual([
      ['MORNING', [[9, 1]]],
      ['AFTERNOON', [[16, 2]]],
      ['EVENING', [[17, 1]]],
    ]);
    expect(startTimes(open, [])).toEqual([]);
  });

  it('puts one time on every chosen day, the closest where it is not open', () => {
    const open = [at(0, 16), at(2, 16), at(4, 14), at(4, 17), at(4, 19)];
    expect(said(pickForDays(open, [0, 2, 4], 16 * 60, 60))).toEqual([
      [0, 16, 60],
      [2, 16, 60],
      [4, 17, 60],
    ]);
  });

  it('shortens a day that is not open long enough', () => {
    const open = [at(0, 16, 120), at(2, 16, 60)];
    expect(said(pickForDays(open, [0, 2], 16 * 60, 90))).toEqual([
      [0, 16, 90],
      [2, 16, 60],
    ]);
  });

  it('sets one length for all, each as far as it can go', () => {
    const open = [at(0, 16, 180), at(2, 16, 90)];
    const picked = pickForDays(open, [0, 2], 16 * 60, 60);
    const longer = lengthForAll(open, picked, 120);
    expect(said(longer)).toEqual([
      [0, 16, 120],
      [2, 16, 90],
    ]);
    expect(said(lengthForAll(open, longer, 30))).toEqual([
      [0, 16, 30],
      [2, 16, 30],
    ]);
  });

  it('moves one day alone', () => {
    const open = [at(0, 16), at(2, 16), at(2, 18, 30)];
    const picked = pickForDays(open, [0, 2], 16 * 60, 60);
    const moved = moveTo(picked, picked[1], open[2]);
    expect(said(moved!)).toEqual([
      [0, 16, 60],
      [2, 18, 30],
    ]);
  });

  it('knows the time and length most days share', () => {
    expect(commonStart([])).toBeNull();
    expect(commonLength([])).toBe(60);
    const picked = [at(0, 14), at(2, 16, 120, 90), at(3, 16, 120, 90)];
    expect(commonStart(picked)).toBe(16 * 60);
    expect(commonLength(picked)).toBe(90);
  });

  it('fills a day in at the time open on most days, nearest 4 PM', () => {
    expect(usualStart([at(0, 9), at(1, 9), at(0, 15), at(1, 15)])).toBe(900);
    expect(usualStart([at(0, 16), at(1, 20), at(2, 20)])).toBe(1200);
    expect(usualStart([])).toBe(960);
  });

  it('moves every day to one time, each at its own length', () => {
    const open = [at(0, 14), at(0, 16), at(2, 16), at(2, 18), at(4, 15)];
    const picked = [at(0, 14, 120, 90), at(2, 18), at(4, 15)];
    expect(said(moveAll(open, picked, 16 * 60))).toEqual([
      [0, 16, 90],
      [2, 16, 60],
      [4, 15, 60],
    ]);
  });

  it('keeps both lessons of a day when all days move', () => {
    const open = [at(0, 14), at(0, 16), at(0, 18), at(2, 16)];
    const moved = moveAll(open, [at(0, 14), at(0, 18), at(2, 16)], 16 * 60);
    expect(moved).toHaveLength(3);
    expect(said(moved)).toContainEqual([0, 16, 60]);
  });

  it('knows whether the days share a time, and which got the closest', () => {
    const open = [at(0, 16), at(0, 18), at(2, 17), at(2, 19)];
    expect(sharedStart(open, [])).toBeNull();
    expect(sharedStart(open, [at(0, 16), at(2, 17)])).toBe(16 * 60);
    expect(isClosest(open, at(2, 17), 16 * 60)).toBe(true);
    // Chosen by hand, or open then after all: not the closest
    expect(isClosest(open, at(2, 19), 16 * 60)).toBe(false);
    expect(isClosest(open, at(0, 18), 16 * 60)).toBe(false);
    expect(sharedStart(open, [at(0, 16), at(2, 19)])).toBeNull();
  });

  it('knows whether the times share a length', () => {
    const open = [at(0, 16), at(2, 16), at(3, 16, 60)];
    const long = [at(0, 16, 120, 90), at(2, 16, 120, 90)];
    expect(sharedLength(open, long)).toBe(90);
    expect(sharedLength(open, [...long, at(3, 16)])).toBe(90);
    expect(sharedLength(open, [long[0], at(2, 16)])).toBeNull();
  });

  it('drops the picks that were taken meanwhile', () => {
    const open = [
      at(0, 16),
      { ...at(2, 16), student_busy: 'Physics' },
      at(3, 16, 60),
    ];
    const picked = [at(0, 16), at(2, 16), at(3, 16, 120, 90), at(4, 16)];
    expect(said(stillOpen(open, picked))).toEqual([[0, 16, 60]]);
  });

  it('spreads the days over the week, only open ones', () => {
    const open = [0, 1, 2, 3, 4, 6].map((day) => at(day, 16));
    expect(spreadDays(open, 2)).toEqual([0, 3]);
    expect(spreadDays(open, 3)).toEqual([0, 2, 4]);
    expect(spreadDays(open.slice(0, 2), 3)).toEqual([0, 1]);
  });

  it('adds, moves and drops a lesson with a tap', () => {
    const open = [at(0, 14), at(0, 16), at(0, 18), at(2, 16), at(3, 16)];
    const one = tapTime([], open[1], 90, 2);
    expect(said(one)).toEqual([[0, 16, 90]]);
    expect(said(tapTime(one, open[2], 60, 2))).toEqual([[0, 18, 90]]);
    expect(tapTime(one, open[1], 60, 2)).toEqual([]);
    const two = tapTime(one, open[3], 60, 2);
    expect(two).toHaveLength(2);
    expect(tapTime(two, open[4], 60, 2)).toBe(two); // full
    // Of two on one day, the nearer moves
    const twice = [open[0], open[2]];
    expect(said(tapTime(twice, at(0, 17), 60, 5))).toEqual([
      [0, 14, 60],
      [0, 17, 60],
    ]);
  });

  it('knows the starts inside a picked lesson, not the one after it', () => {
    const picked = [at(1, 15, 120, 90)];
    expect(isInside(picked, at(1, 15))).toBe(false);
    expect(isInside(picked, at(1, 16))).toBe(true);
    expect(isInside(picked, at(1, 16.5))).toBe(false);
  });

  it('says how many weeks the hours last', () => {
    expect(weeksOfHours(10, [])).toBeNull();
    expect(weeksOfHours(10, [at(1, 15), at(4, 15, 120, 90)])).toBe(4);
    expect(weeksOfHours(1, [at(1, 15, 240, 240)])).toBe(1);
  });

  it('never overlaps or runs past an opening, whatever is chosen', () => {
    let state = 7;
    const roll = (n: number) => {
      state = (state * 1103515245 + 12345) % 2147483648;
      return Math.floor((state / 2147483648) * n);
    };
    for (let round = 0; round < 400; round += 1) {
      const starts = new Map<number, TutorOpening>();
      for (let i = 0; i < 50; i += 1) {
        const [day, half] = [roll(7), roll(48)];
        const opening = at(day, half / 2, 30 * (1 + roll(12)));
        starts.set(day * 48 + half, opening);
      }
      const open = [...starts.values()];
      const days = [0, 1, 2, 3, 4, 5, 6].filter(() => roll(2));
      let picked = pickForDays(open, days, roll(48) * 30, 30 * (1 + roll(12)));
      picked = lengthForAll(open, picked, 30 * (1 + roll(12)));
      const time = picked[roll(picked.length || 1)];
      const other =
        time && open.find((item) => weekdayOf(item) === weekdayOf(time));
      if (other) picked = moveTo(picked, time, other) ?? picked;
      picked = tapTime(picked, open[roll(open.length)], 90, 5);
      const count = picked.length;
      picked = moveAll(open, picked, roll(48) * 30);
      expect(picked).toHaveLength(count);
      expect(new Set(picked.map(weekdayOf)).size).toBe(picked.length);
      expect(stillOpen(open, picked)).toEqual(picked);
      picked.forEach((item, i) => {
        expect(item.duration_minutes).toBeGreaterThanOrEqual(30);
        expect(item.duration_minutes).toBeLessThanOrEqual(item.max_minutes!);
        picked
          .slice(i + 1)
          .forEach((next) => expect(openingsOverlap(item, next)).toBe(false));
      });
    }
  });
});
