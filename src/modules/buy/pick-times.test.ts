import { describe, expect, it } from 'vitest';
import {
  canPick,
  changeLength,
  groupOpeningsByDay,
  openingsOverlap,
  pickedTimesLabel,
  toPattern,
  togglePick,
  weeklyHoursPicked,
  type TutorOpening,
} from './pick-times';
import { localParts } from '../../lib/usual-times';

// Cairo is UTC+2 in December; the openings are Cairo-based entries
const opening = (
  wday: number,
  minute: number,
  nextStart: string,
  duration = 60,
): TutorOpening => ({
  wday,
  minute_of_day: minute,
  duration_minutes: duration,
  next_start: nextStart,
});

const sun4 = opening(0, 960, '2026-12-06T16:00:00+02:00');
const sun430 = opening(0, 990, '2026-12-06T16:30:00+02:00');
const sun6 = opening(0, 1080, '2026-12-06T18:00:00+02:00');
const tue4 = opening(2, 960, '2026-12-08T16:00:00+02:00');
const sat23 = opening(6, 1410, '2026-12-05T23:30:00+02:00');
const sun0 = opening(0, 0, '2026-12-06T00:00:00+02:00');

describe('openingsOverlap', () => {
  it('sees times that run into each other, across the week end too', () => {
    expect(openingsOverlap(sun4, sun430)).toBe(true);
    expect(openingsOverlap(sun4, sun6)).toBe(false);
    expect(openingsOverlap(sun4, tue4)).toBe(false);
    // Saturday 23:30 for an hour runs into Sunday 00:00
    expect(openingsOverlap(sat23, sun0)).toBe(true);
    expect(openingsOverlap(sun0, sat23)).toBe(true);
  });

  it('lets one end where the next starts', () => {
    const sun5 = opening(0, 1020, '2026-12-06T17:00:00+02:00');
    expect(openingsOverlap(sun4, sun5)).toBe(false);
  });
});

describe('togglePick', () => {
  it('with one to pick, another time replaces the first', () => {
    expect(togglePick([sun4], tue4, 1)).toEqual([tue4]);
  });

  it('adds up to the number needed, never an overlapping one', () => {
    let picked = togglePick([], sun4, 2);
    picked = togglePick(picked, sun430, 2);
    expect(picked).toEqual([sun4]);
    picked = togglePick(picked, tue4, 2);
    expect(picked).toEqual([sun4, tue4]);
    // Full: nothing more is added
    expect(togglePick(picked, sun6, 2)).toEqual([sun4, tue4]);
  });

  it('takes a picked time off again', () => {
    expect(togglePick([sun4, tue4], sun4, 2)).toEqual([tue4]);
  });
});

describe('canPick', () => {
  it('blocks overlaps and extra times, never a picked one', () => {
    expect(canPick([sun4], sun430, 2)).toBe(false);
    expect(canPick([sun4], tue4, 2)).toBe(true);
    expect(canPick([sun4, tue4], sun6, 2)).toBe(false);
    expect(canPick([sun4, tue4], sun4, 2)).toBe(true);
    expect(canPick([sun4], sun430, 1)).toBe(true);
  });
});

describe('toPattern', () => {
  it('sends the Cairo entries exactly as received, in weekly order', () => {
    expect(toPattern([tue4, sun4])).toEqual([
      { wday: 0, minute_of_day: 960, duration_minutes: 60 },
      { wday: 2, minute_of_day: 960, duration_minutes: 60 },
    ]);
  });
});

describe('localParts', () => {
  it('reads the weekday and time in the given zone', () => {
    expect(localParts('2026-12-06T16:00:00+02:00', 'Africa/Cairo')).toEqual({
      weekday: 0,
      minutes: 960,
    });
    // 16:00 Cairo is 18:00 in Dubai
    expect(localParts('2026-12-06T16:00:00+02:00', 'Asia/Dubai')).toEqual({
      weekday: 0,
      minutes: 1080,
    });
    // and 23:30 Cairo on Saturday is Sunday 01:30 in Dubai
    expect(localParts(sat23.next_start, 'Asia/Dubai')).toEqual({
      weekday: 0,
      minutes: 90,
    });
  });
});

describe('groupOpeningsByDay', () => {
  it('groups by the viewer’s day, soonest day first, times in order', () => {
    const days = groupOpeningsByDay([tue4, sun6, sun4], 'Africa/Cairo');
    expect(days.map((d) => d.weekday)).toEqual([0, 2]);
    expect(days[0].openings).toEqual([sun4, sun6]);
    expect(days[1].openings).toEqual([tue4]);
  });

  it('moves a time to the next day when the viewer is ahead of Cairo', () => {
    const days = groupOpeningsByDay([sat23, sun4], 'Asia/Dubai');
    expect(days).toHaveLength(1);
    expect(days[0].weekday).toBe(0);
    expect(days[0].openings).toEqual([sat23, sun4]);
  });

  it('is empty without openings', () => {
    expect(groupOpeningsByDay([])).toEqual([]);
  });
});

describe('pickedTimesLabel', () => {
  it('reads the picked times in weekly order, in the viewer’s zone', () => {
    expect(pickedTimesLabel([tue4, sun4], 'en-US', 'Africa/Cairo')).toBe(
      'Sun 4:00 PM · Tue 4:00 PM',
    );
    expect(pickedTimesLabel([sun4], 'en-US', 'Asia/Dubai')).toBe('Sun 6:00 PM');
  });
});

describe('changeLength', () => {
  const long = { ...sun4, max_minutes: 120 };

  it('goes up to what is open and down to half an hour', () => {
    const ninety = changeLength([long, tue4], long, 30)!;
    expect(ninety.map((time) => time.duration_minutes)).toEqual([90, 60]);
    expect(weeklyHoursPicked(ninety)).toBe(2.5);
    expect(changeLength([sun4], sun4, 30)).toBeNull();
    // Open for less since it was picked
    expect(changeLength(ninety, ninety[0], 30, 90)).toBeNull();
    const thirty = changeLength([sun4], sun4, -30)!;
    expect(changeLength(thirty, thirty[0], -30)).toBeNull();
  });

  it('does not run into another picked time', () => {
    const sun5 = opening(0, 1020, '2026-12-06T17:00:00+02:00');
    expect(changeLength([long, sun5], long, 30)).toBeNull();
    expect(changeLength([long, sun6], long, 60)).not.toBeNull();
  });

  it('leaves a longer time the same pick, sent at its length', () => {
    const ninety = changeLength([long], long, 30)!;
    expect(toPattern(ninety)[0].duration_minutes).toBe(90);
    expect(togglePick(ninety, long, 2)).toEqual([]);
  });

  it('is picked at an hour, or less when only less fits', () => {
    expect(togglePick([], long, 1)[0].duration_minutes).toBe(60);
    const short = { ...sun4, max_minutes: 30 };
    expect(togglePick([], short, 1)[0].duration_minutes).toBe(30);
  });

  it('shows the end once a lesson is not an hour', () => {
    const ninety = changeLength([long, tue4], long, 30)!;
    expect(pickedTimesLabel(ninety, 'en-US', 'Africa/Cairo')).toBe(
      'Sun 4:00 PM – 5:30 PM · Tue 4:00 PM – 5:00 PM',
    );
  });
});
