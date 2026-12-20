/**
 * Changing a package's weekly times by swapping them one at a time (chat,
 * 20 Dec 2026): each current time can be swapped for one of the tutor's
 * open times of the same length, so the new pattern always takes the same
 * hours a week as now (ScheduleChanges::Create refuses anything else).
 * Every entry is UTC { wday, minute_of_day, duration_minutes }, Sunday = 0.
 */
import type { WeeklyEntry } from '../hooks/useFreezes';
import { localParts, weeklyEntryDate } from './usual-times';

const WEEK_MINUTES = 7 * 1440;

/** Which current time (by index) becomes which new one */
export type Swaps = Record<number, WeeklyEntry>;

export const sameEntry = (a: WeeklyEntry, b: WeeklyEntry) =>
  a.wday === b.wday &&
  a.minute_of_day === b.minute_of_day &&
  a.duration_minutes === b.duration_minutes;

const startOf = (entry: WeeklyEntry) => entry.wday * 1440 + entry.minute_of_day;

/** Whether two weekly times overlap, across the end of the week too */
export const overlaps = (a: WeeklyEntry, b: WeeklyEntry) => {
  // How many minutes after a's start b starts, going round the week
  const gap =
    (((startOf(b) - startOf(a)) % WEEK_MINUTES) + WEEK_MINUTES) % WEEK_MINUTES;
  return (
    gap < a.duration_minutes ||
    (WEEK_MINUTES - gap) % WEEK_MINUTES < b.duration_minutes
  );
};

/** The new pattern: every current time, swapped where the family chose to */
export const buildSwapPattern = (current: WeeklyEntry[], swaps: Swaps) =>
  current.map((entry, index) => swaps[index] ?? entry);

/**
 * The open times the current time at `index` can be swapped for: the same
 * length, not one of the current times, and clear of every time the new
 * pattern keeps (the other current times and the other swaps).
 */
export const swapChoices = <T extends WeeklyEntry>(
  openings: T[],
  current: WeeklyEntry[],
  swaps: Swaps,
  index: number,
): T[] => {
  const row = current[index];
  if (!row) return [];
  const others = buildSwapPattern(current, swaps).filter((_, i) => i !== index);
  return openings.filter(
    (opening) =>
      opening.duration_minutes === row.duration_minutes &&
      !current.some((entry) => sameEntry(entry, opening)) &&
      !others.some((entry) => overlaps(entry, opening)),
  );
};

/** Saturday first, as the week runs for most of our families */
const dayOrder = (weekday: number) => (weekday + 1) % 7;

export interface SwapDay<T> {
  /** The viewer's weekday, 0 = Sunday */
  weekday: number;
  /** That day's times, earliest first */
  items: T[];
}

/** The times grouped by the viewer's own day, Saturday to Friday */
export const groupByLocalDay = <T extends WeeklyEntry>(
  entries: T[],
  timeZone?: string,
  now: Date = new Date(),
): SwapDay<T>[] => {
  const days = new Map<number, { minutes: number; item: T }[]>();
  entries.forEach((item) => {
    const { weekday, minutes } = localParts(
      weeklyEntryDate(item, now),
      timeZone,
    );
    days.set(weekday, [...(days.get(weekday) ?? []), { minutes, item }]);
  });
  return Array.from(days.entries())
    .sort(([a], [b]) => dayOrder(a) - dayOrder(b))
    .map(([weekday, list]) => ({
      weekday,
      items: list.sort((a, b) => a.minutes - b.minutes).map((x) => x.item),
    }));
};
