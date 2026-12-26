/**
 * Planning a week in few taps (26 Dec 2026): the days are chosen together,
 * one time goes to all of them, and a day the tutor isn't open then gets its
 * closest open time. Everything on the viewer's clock.
 */
import {
  LENGTH_STEP,
  USUAL_LENGTH,
  groupOpeningsByDay,
  longestOf,
  openingKey,
  openingsOverlap,
  weeklyHoursPicked,
  type TutorOpening,
} from '../../modules/buy/pick-times';

export type DayPart = 'MORNING' | 'AFTERNOON' | 'EVENING';

const NOON = 12 * 60;
const EVENING_FROM = 17 * 60;
const AFTER_SCHOOL = 16 * 60;

export interface PlannerDay {
  /** 0 = Sunday */
  weekday: number;
  /** An instant on that weekday, to write its name with */
  sample: Date;
  openings: TutorOpening[];
}

/** The weekday of a weekly time, 0 = Sunday */
export const weekdayOf = (time: TutorOpening) =>
  new Date(time.next_start).getDay();

/** Minutes past midnight a weekly time starts at */
export const startOf = (time: TutorOpening) => {
  const date = new Date(time.next_start);
  return date.getHours() * 60 + date.getMinutes();
};

/** The seven days, Sunday first, also those the tutor has nothing open on */
export const plannerDays = (
  openings: TutorOpening[],
  now = new Date(),
): PlannerDay[] => {
  const open = groupOpeningsByDay(openings);
  return Array.from({ length: 7 }, (_, weekday) => ({
    weekday,
    sample: new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate() + weekday - now.getDay(),
      12,
    ),
    openings: open.find((day) => day.weekday === weekday)?.openings ?? [],
  }));
};

export interface StartTime {
  /** Minutes past midnight */
  minutes: number;
  /** An instant at that time, to write it with */
  sample: Date;
  /** On how many of the chosen days the tutor is open then */
  days: number;
}

/** Every time open on any of the chosen days, by part of the day */
export const startTimes = (openings: TutorOpening[], weekdays: number[]) => {
  const starts = new Map<number, StartTime>();
  openings
    .filter((opening) => weekdays.includes(weekdayOf(opening)))
    .forEach((opening) => {
      const minutes = startOf(opening);
      const known = starts.get(minutes);
      starts.set(minutes, {
        minutes,
        sample: known?.sample ?? new Date(opening.next_start),
        days: (known?.days ?? 0) + 1,
      });
    });
  const partOf = ({ minutes }: StartTime): DayPart => {
    if (minutes < NOON) return 'MORNING';
    return minutes < EVENING_FROM ? 'AFTERNOON' : 'EVENING';
  };
  const sorted = [...starts.values()].sort((a, b) => a.minutes - b.minutes);
  return (['MORNING', 'AFTERNOON', 'EVENING'] as DayPart[])
    .map((part) => ({
      part,
      starts: sorted.filter((start) => partOf(start) === part),
    }))
    .filter((group) => group.starts.length > 0);
};

/** What most of the values are (the first of them when even); null for none */
const mostCommon = (values: number[]) => {
  const count = (value: number) => values.filter((v) => v === value).length;
  return values.reduce<number | null>(
    (best, value) =>
      best === null || count(value) > count(best) ? value : best,
    null,
  );
};

/** The time and the length the picked days share */
export const commonStart = (picked: TutorOpening[]) =>
  mostCommon(picked.map(startOf));
export const commonLength = (picked: TutorOpening[]) =>
  mostCommon(picked.map((time) => time.duration_minutes)) ?? USUAL_LENGTH;

/** The opening at this length, or the longest under it that fits beside the
 * others; null when not even half an hour does */
const fitted = (
  opening: TutorOpening,
  minutes: number,
  others: TutorOpening[],
): TutorOpening | null => {
  for (
    let length = Math.min(minutes, longestOf(opening));
    length >= LENGTH_STEP;
    length -= LENGTH_STEP
  ) {
    const time = { ...opening, duration_minutes: length };
    if (!others.some((other) => openingsOverlap(other, time))) return time;
  }
  return null;
};

/** The day's open time at `start`, or the closest to it (the earlier of two) */
const closest = (
  openings: TutorOpening[],
  weekday: number,
  start: number,
  minutes: number,
  others: TutorOpening[],
): TutorOpening | null =>
  openings
    .filter((opening) => weekdayOf(opening) === weekday)
    .sort(
      (a, b) =>
        Math.abs(startOf(a) - start) - Math.abs(startOf(b) - start) ||
        startOf(a) - startOf(b),
    )
    .reduce<TutorOpening | null>(
      (found, opening) => found ?? fitted(opening, minutes, others),
      null,
    );

/** One time for all these days, in place of what was picked on them */
export const pickForDays = (
  openings: TutorOpening[],
  weekdays: number[],
  start: number,
  minutes: number,
  kept: TutorOpening[] = [],
): TutorOpening[] =>
  weekdays.reduce<TutorOpening[]>((picked, weekday) => {
    const time = closest(openings, weekday, start, minutes, picked);
    return time ? [...picked, time] : picked;
  }, kept);

/** Every picked time at this length, or as near under it as fits */
export const lengthForAll = (
  openings: TutorOpening[],
  picked: TutorOpening[],
  minutes: number,
): TutorOpening[] =>
  picked.reduce<TutorOpening[]>((done, time, index) => {
    const opening =
      openings.find((item) => openingKey(item) === openingKey(time)) ?? time;
    const others = [...done, ...picked.slice(index + 1)];
    return [...done, fitted(opening, minutes, others) ?? time];
  }, []);

/** One picked time moved to another opening of its day; null if it can't */
export const moveTo = (
  picked: TutorOpening[],
  time: TutorOpening,
  opening: TutorOpening,
): TutorOpening[] | null => {
  const others = picked.filter((item) => item !== time);
  const moved = fitted(opening, time.duration_minutes, others);
  return moved && picked.map((item) => (item === time ? moved : item));
};

/** The time a day gets by itself: open on the most days, nearest 4 PM */
export const usualStart = (openings: TutorOpening[]): number => {
  const starts = startTimes(openings, [0, 1, 2, 3, 4, 5, 6]).flatMap(
    (group) => group.starts,
  );
  const [best] = starts.sort(
    (a, b) =>
      b.days - a.days ||
      Math.abs(a.minutes - AFTER_SCHOOL) - Math.abs(b.minutes - AFTER_SCHOOL),
  );
  return best?.minutes ?? AFTER_SCHOOL;
};

/** So many of the open days, spread over the week */
export const spreadDays = (openings: TutorOpening[], count: number) => {
  const open = [...new Set(openings.map(weekdayOf))].sort((a, b) => a - b);
  if (open.length <= count) return open;
  return Array.from(
    { length: count },
    (_, index) => open[Math.floor((index * open.length) / count)],
  );
};

/**
 * A tap on a time in the week: a picked one is dropped; else the day's lesson
 * moves there (the nearest, if it has two), or the day gets its first.
 */
export const tapTime = (
  picked: TutorOpening[],
  opening: TutorOpening,
  minutes: number,
  most: number,
): TutorOpening[] => {
  const key = openingKey(opening);
  if (picked.some((time) => openingKey(time) === key))
    return picked.filter((time) => openingKey(time) !== key);
  const gap = (time: TutorOpening) =>
    Math.abs(startOf(time) - startOf(opening));
  const [nearest] = picked
    .filter((time) => weekdayOf(time) === weekdayOf(opening))
    .sort((a, b) => gap(a) - gap(b));
  if (nearest) return moveTo(picked, nearest, opening) ?? picked;
  if (picked.length >= most) return picked;
  const time = fitted(opening, minutes, picked);
  return time ? [...picked, time] : picked;
};

/** A start that falls inside a lesson already picked */
export const isInside = (picked: TutorOpening[], opening: TutorOpening) =>
  picked.some(
    (time) =>
      openingKey(time) !== openingKey(opening) &&
      openingsOverlap(time, { ...opening, duration_minutes: 1 }),
  );

/** How many weeks the hours last with these times; null when none are picked */
export const weeksOfHours = (hours: number, picked: TutorOpening[]) => {
  const weekly = weeklyHoursPicked(picked);
  if (weekly <= 0 || hours <= 0) return null;
  return Math.max(1, Math.round(hours / weekly));
};
