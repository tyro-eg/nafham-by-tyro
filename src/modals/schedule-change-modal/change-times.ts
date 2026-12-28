/**
 * Changing a course's weekly times with the picker used to set them (26 Dec
 * 2026): the current times are picked at first, each can be dropped, moved,
 * made longer or shorter, and days added (29 Dec 2026: the hours a week need
 * not stay as they are). Entries are UTC here, as the package and the
 * openings of a change give them.
 */
import type { WeeklyEntry } from '../../hooks/useFreezes';
import type { ChangeOpening } from '../../hooks/useScheduleChanges';
import { weeklyEntryDate } from '../../lib/usual-times';
import { MAX_SWAP_TIMES, patternKey } from '../../lib/weekly-swap';
import {
  USUAL_LENGTH,
  openingKey,
  weeklyHoursPicked,
  type TutorOpening,
} from '../../modules/buy/pick-times';

/** A weekly entry as the picker takes it: with when it is this week */
const onThisWeek = (
  entry: WeeklyEntry & Partial<TutorOpening>,
): TutorOpening => ({
  ...entry,
  next_start: weeklyEntryDate(entry).toISOString(),
});

/** The current times, picked at first */
export const currentTimes = (current: WeeklyEntry[]): TutorOpening[] =>
  current.map((entry) => onThisWeek(entry));

/** The shortest lesson to ask openings for: an hour, or the course's own
 * shorter one, so a half-hour time finds half-hour openings */
export const openingLength = (current: WeeklyEntry[]) =>
  Math.min(USUAL_LENGTH, ...current.map((entry) => entry.duration_minutes));

/**
 * What can be picked: the openings the student is free at, and the current
 * times even where the tutor has not opened them, which can always stay (at
 * their length or less).
 */
export const timesToPick = (
  openings: ChangeOpening[],
  current: WeeklyEntry[],
): TutorOpening[] => {
  const free = openings
    .filter((opening) => !opening.student_busy)
    .map((opening) =>
      onThisWeek({
        ...opening,
        // Picked at an hour, or less when only less fits
        duration_minutes: Math.min(
          USUAL_LENGTH,
          opening.max_minutes ?? opening.duration_minutes,
        ),
      }),
    );
  const byKey = new Map(free.map((opening) => [openingKey(opening), opening]));
  currentTimes(current).forEach((time) => {
    const key = openingKey(time);
    const open = byKey.get(key);
    const longest = Math.max(open?.max_minutes ?? 0, time.duration_minutes);
    byKey.set(key, { ...(open ?? time), max_minutes: longest });
  });
  return [...byKey.values()];
};

/** Up to five times, or as many as the course has now */
export const mostTimes = (current: WeeklyEntry[]) =>
  Math.max(MAX_SWAP_TIMES, current.length);

/** What stops the proposal being sent, or null when it can go */
export const changeProblem = (
  picked: WeeklyEntry[],
  current: WeeklyEntry[],
): 'empty' | 'same' | null => {
  if (picked.length === 0) return 'empty';
  if (patternKey(picked) === patternKey(current)) return 'same';
  return null;
};

/** Whether the new times take more or fewer hours a week, or null for as many */
export const hoursChange = (
  picked: WeeklyEntry[],
  current: WeeklyEntry[],
): 'MORE' | 'FEWER' | null => {
  const now = weeklyHoursPicked(current);
  const next = weeklyHoursPicked(picked);
  if (now === 0 || next === 0 || next === now) return null;
  return next > now ? 'MORE' : 'FEWER';
};
