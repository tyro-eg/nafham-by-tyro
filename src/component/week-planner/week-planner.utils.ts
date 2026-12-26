/** The week planner's days, parts of the day and sums, on the viewer's clock */
import { localParts } from '../../lib/usual-times';
import {
  groupOpeningsByDay,
  isPicked,
  openingsOverlap,
  weeklyHoursPicked,
  type TutorOpening,
} from '../../modules/buy/pick-times';

export type DayPart = 'MORNING' | 'AFTERNOON' | 'EVENING';

const NOON = 12 * 60;
const EVENING_FROM = 17 * 60;

export interface PlannerDay {
  /** 0 = Sunday */
  weekday: number;
  /** An instant on that weekday, to write its name with */
  sample: Date;
  openings: TutorOpening[];
  picked: TutorOpening[];
}

const DAY_MS = 86_400_000;

/** The seven days, Sunday first, also those the tutor has nothing open on */
export const plannerDays = (
  openings: TutorOpening[],
  picked: TutorOpening[],
  now = Date.now(),
): PlannerDay[] => {
  const open = groupOpeningsByDay(openings);
  const chosen = groupOpeningsByDay(picked);
  const today = new Date(now).getDay();
  return Array.from({ length: 7 }, (_, weekday) => ({
    weekday,
    sample: new Date(now + (weekday - today) * DAY_MS),
    openings: open.find((day) => day.weekday === weekday)?.openings ?? [],
    picked: chosen.find((day) => day.weekday === weekday)?.openings ?? [],
  }));
};

/** The day shown first: one with a time picked, else the first open one */
export const firstDay = (days: PlannerDay[]) =>
  (
    days.find((day) => day.picked.length > 0) ??
    days.find((day) => day.openings.length > 0)
  )?.weekday ?? 0;

/** A day's times by part of the day, leaving out the empty parts */
export const byDayPart = (openings: TutorOpening[]) => {
  const partOf = (opening: TutorOpening): DayPart => {
    const { minutes } = localParts(opening.next_start);
    if (minutes < NOON) return 'MORNING';
    return minutes < EVENING_FROM ? 'AFTERNOON' : 'EVENING';
  };
  return (['MORNING', 'AFTERNOON', 'EVENING'] as DayPart[])
    .map((part) => ({
      part,
      openings: openings.filter((opening) => partOf(opening) === part),
    }))
    .filter((group) => group.openings.length > 0);
};

/** A start that falls inside a lesson already picked */
export const isCovered = (picked: TutorOpening[], opening: TutorOpening) =>
  !isPicked(picked, opening) &&
  picked.some((item) =>
    openingsOverlap(item, { ...opening, duration_minutes: 1 }),
  );

/** How many weeks the hours last with these times; null when none are picked */
export const weeksOfHours = (hours: number, picked: TutorOpening[]) => {
  const weekly = weeklyHoursPicked(picked);
  if (weekly <= 0 || hours <= 0) return null;
  return Math.max(1, Math.round(hours / weekly));
};
