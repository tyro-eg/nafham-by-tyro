import { describe, expect, it } from 'vitest';

import {
  commonLength,
  commonStart,
  isClosest,
  isInside,
  isShorterThere,
  lengthForAll,
  lessonAt,
  longerStop,
  longerStops,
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
  changeLength,
  isPicked,
  longestOf,
  openingKey,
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

  it('says which lesson a tap would book: its length is the one it gets', () => {
    const open = [at(0, 15), at(0, 16, 60), at(2, 16, 60), at(2, 15, 30, 30)];
    const length = (picked: TutorOpening[], index: number, minutes: number) =>
      lessonAt(picked, open[index], minutes)?.duration_minutes;
    expect(length([], 0, 60)).toBe(60);
    expect(length([], 0, 120)).toBe(120);
    expect(length([], 2, 120)).toBe(60);
    expect(length([], 3, 60)).toBe(30);
    // A picked day's lesson moves there at its own length
    const [picked] = tapTime([], open[0], 90, 5);
    expect(length([picked], 1, 30)).toBe(60);
    [0, 1, 2, 3].forEach((index) => {
      const after = tapTime([], open[index], 120, 5);
      expect(after).toEqual([lessonAt([], open[index], 120)]);
    });
  });

  it('says what keeps a lesson from being longer', () => {
    const early = { ...at(0, 15, 60), limited_by: 'hours' as const };
    const late = at(0, 16, 120);
    expect(longerStop([early, late], [early], early)).toBe('hours');
    expect(longerStop([at(1, 15, 60)], [at(1, 15, 60)], at(1, 15, 60))).toBe(
      'tutor',
    );
    expect(longerStop([late], [late], late)).toBeNull();
    const free = at(0, 15, 120);
    expect(longerStop([free, late], [free, late], free)).toBe('student');
  });

  it('says when a time gives a shorter lesson, by the lesson that moves there', () => {
    const [long, short] = [at(0, 14, 180, 120), at(0, 19, 180, 60)];
    const open = [long, short, at(0, 12, 60), at(0, 20.5, 60), at(2, 16, 60)];
    const picked = [long, short];
    // 12:00 is nearest the two-hour lesson, 8:30 PM the one-hour one
    expect(isShorterThere(picked, open[2], 60)).toBe(true);
    expect(isShorterThere(picked, open[3], 120)).toBe(false);
    expect(isShorterThere(picked, long, 180)).toBe(false);
    expect(isShorterThere(picked, open[4], 120)).toBe(true);
    expect(isShorterThere([], open[4], 60)).toBe(false);
  });

  it('groups the lessons that can not be longer by what stops them', () => {
    const open = [
      { ...at(3, 15, 60), limited_by: 'hours' as const },
      at(0, 15, 60),
      at(1, 15, 180),
      { ...at(4, 15, 60), limited_by: 'hours' as const },
    ];
    const stops = longerStops(
      open,
      open.map((time) => ({ ...time, duration_minutes: 60 })),
    );
    expect([...stops.keys()].sort()).toEqual(['hours', 'tutor']);
    expect(stops.get('hours')!.map(weekdayOf).sort()).toEqual([3, 4]);
  });

  it('shows on every time what a tap there books, whatever is picked', () => {
    let state = 11;
    const roll = (n: number) => {
      state = (state * 1103515245 + 12345) % 2147483648;
      return Math.floor((state / 2147483648) * n);
    };
    for (let round = 0; round < 300; round += 1) {
      const starts = new Map<string, TutorOpening>();
      for (let i = 0; i < 40; i += 1) {
        const opening = at(roll(4), roll(47) / 2, 30 * (1 + roll(12)));
        starts.set(openingKey(opening), opening);
      }
      const open = [...starts.values()];
      const picked = open.reduce<TutorOpening[]>((week, opening) => {
        const time = {
          ...opening,
          duration_minutes: 30 * (1 + roll(opening.max_minutes! / 30)),
        };
        const fits = !week.some((other) => openingsOverlap(other, time));
        return week.length < 5 && fits ? [...week, time] : week;
      }, []);
      const wanted = 30 * (1 + roll(12));
      open
        .filter((opening) => !isPicked(picked, opening))
        .forEach((opening) => {
          const lesson = lessonAt(picked, opening, wanted);
          const after = tapTime(picked, opening, wanted, 7);
          if (lesson) expect(after).toContainEqual(lesson);
          else expect(after).toEqual(picked);
        });
      // The plus is greyed exactly when a reason is given
      picked.forEach((time) => {
        const longest = longestOf(
          open.find((item) => openingKey(item) === openingKey(time))!,
        );
        const longer = changeLength(picked, time, 30, longest);
        expect(longerStop(open, picked, time) === null).toBe(longer !== null);
      });
    }
  });
});
