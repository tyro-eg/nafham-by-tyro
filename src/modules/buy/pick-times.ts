/**
 * Picking a tutor's exact weekly times in the buy wizard. The tutor list
 * (GET /purchases/tutors) gives each tutor's `openings` inside the payer's
 * weekly range: a weekly time as the backend keeps it (wday, minute of day
 * and length, in Cairo time) with its next start (ISO 8601). The page shows
 * them from `next_start` in the browser's time zone and sends back the
 * Cairo entries as the line's `pattern`: only their length can change, half
 * an hour at a time, up to the opening's `max_minutes` (26 Dec 2026).
 */
import type { WeeklyEntry } from '../../hooks/useFreezes';
import { localParts } from '../../lib/usual-times';
import { shownZone } from '../../lib/clock';

/** One weekly time the tutor is open for, inside the payer's range */
export interface TutorOpening extends WeeklyEntry {
  next_start: string;
  /** The lesson the child already has at this time ("Biology with Reem
   * Ossama"): it can't be picked */
  student_busy?: string | null;
  /** The longest lesson that can start then: how long the tutor stays open,
   * the hours there are, and the child's next lesson */
  max_minutes?: number;
  /** What stops it being longer: the tutor's open time, the student's next
   * lesson, the hours left, or the longest a lesson can be */
  limited_by?: 'tutor' | 'student' | 'hours' | 'length';
  /** When changing times: in how many of the weeks ahead the tutor is open then */
  open_weeks?: number;
  published_weeks?: number;
}

/** A lesson is half an hour at least, and grows by half hours */
export const LENGTH_STEP = 30;
/** The length a time is picked at first, and that needs no saying */
export const USUAL_LENGTH = 60;

const WEEK_MINUTES = 7 * 24 * 60;

/** The entry as the payment wants it: Cairo-based, exactly as received */
export const toWeeklyEntry = (opening: WeeklyEntry): WeeklyEntry => ({
  wday: opening.wday,
  minute_of_day: opening.minute_of_day,
  duration_minutes: opening.duration_minutes,
});

/** The same weekly start, whatever its length or next start */
export const openingKey = (
  opening: Pick<WeeklyEntry, 'wday' | 'minute_of_day'>,
) => `${opening.wday}-${opening.minute_of_day}`;

/** Two weekly times that would run into each other (the week wraps) */
export const openingsOverlap = (a: WeeklyEntry, b: WeeklyEntry) => {
  const startA = a.wday * 1440 + a.minute_of_day;
  const startB = b.wday * 1440 + b.minute_of_day;
  return [-WEEK_MINUTES, 0, WEEK_MINUTES].some((shift) => {
    const from = startB + shift;
    return (
      startA < from + b.duration_minutes && from < startA + a.duration_minutes
    );
  });
};

export const isPicked = (picked: WeeklyEntry[], opening: WeeklyEntry) =>
  picked.some((item) => openingKey(item) === openingKey(opening));

/** Whether a time can be added: not one already picked, no overlap, room left
 * (with one to pick, another time simply replaces it) */
export const canPick = (
  picked: WeeklyEntry[],
  opening: WeeklyEntry,
  required: number,
) => {
  if (isPicked(picked, opening)) return true;
  if (required === 1) return true;
  if (picked.length >= required) return false;
  return !picked.some((item) => openingsOverlap(item, opening));
};

/** Tapping a time: off when picked, on when it fits, else nothing changes */
export const togglePick = <T extends TutorOpening>(
  picked: T[],
  opening: T,
  required: number,
): T[] => {
  if (isPicked(picked, opening)) {
    return picked.filter((item) => openingKey(item) !== openingKey(opening));
  }
  // An hour, or less when only less fits
  const added = {
    ...opening,
    duration_minutes: Math.min(opening.duration_minutes, longestOf(opening)),
  };
  if (required === 1) return [added];
  if (!canPick(picked, opening, required)) return picked;
  return [...picked, added];
};

/** The longest lesson an opening takes (as offered, when the server says none) */
export const longestOf = (opening: TutorOpening) =>
  opening.max_minutes ?? opening.duration_minutes;

/**
 * The picked times with one of them made longer or shorter by `step`
 * minutes; null when it can't be: under half an hour, longer than the
 * opening takes, or into another picked time.
 */
export const changeLength = <T extends TutorOpening>(
  picked: T[],
  time: T,
  step: number,
  longest: number = longestOf(time),
): T[] | null => {
  const minutes = time.duration_minutes + step;
  if (minutes < LENGTH_STEP || (step > 0 && minutes > longest)) return null;
  const changed = { ...time, duration_minutes: minutes };
  const key = openingKey(time);
  const clash = picked.some(
    (item) => openingKey(item) !== key && openingsOverlap(item, changed),
  );
  if (clash) return null;
  return picked.map((item) => (openingKey(item) === key ? changed : item));
};

/** "30 min", "1.5 h" */
export const lengthLabel = (
  minutes: number,
  t: (key: string, values: Record<string, number>) => string,
) =>
  minutes < 60
    ? t('SESSION_CHANGES.SET_TIMES.LENGTH_MINUTES', { minutes })
    : t('SESSION_CHANGES.SET_TIMES.LENGTH_HOURS', { count: minutes / 60 });

/** Hours a week of these times: 1.5 for 90 minutes */
export const weeklyHoursPicked = (picked: WeeklyEntry[]) =>
  picked.reduce((sum, item) => sum + item.duration_minutes, 0) / 60;

/** The line's `pattern`: Cairo entries, as received, in weekly order */
export const toPattern = (picked: WeeklyEntry[]): WeeklyEntry[] =>
  picked
    .map(toWeeklyEntry)
    .sort((a, b) => a.wday - b.wday || a.minute_of_day - b.minute_of_day);

export interface OpeningDay<T extends TutorOpening> {
  /** 0 = Sunday, in the viewer's time zone */
  weekday: number;
  openings: T[];
}

/**
 * The openings grouped by the day they fall on in the viewer's time zone,
 * the soonest day first, each day's times in clock order.
 */
export const groupOpeningsByDay = <T extends TutorOpening>(
  openings: T[],
  timeZone?: string,
): OpeningDay<T>[] => {
  const sorted = [...openings].sort(
    (a, b) => Date.parse(a.next_start) - Date.parse(b.next_start),
  );
  const days: OpeningDay<T>[] = [];
  sorted.forEach((opening) => {
    const { weekday } = localParts(opening.next_start, timeZone);
    const day = days.find((d) => d.weekday === weekday);
    if (day) day.openings.push(opening);
    else days.push({ weekday, openings: [opening] });
  });
  days.forEach((day) =>
    day.openings.sort(
      (a, b) =>
        localParts(a.next_start, timeZone).minutes -
        localParts(b.next_start, timeZone).minutes,
    ),
  );
  return days;
};

/** "Sun 4:00 PM", from the next start, in the viewer's time zone */
export const openingLabel = (
  opening: TutorOpening,
  locale: string,
  timeZone: string | undefined = shownZone(),
) => {
  const date = new Date(opening.next_start);
  const day = date.toLocaleDateString(locale, { weekday: 'short', timeZone });
  const time = date.toLocaleTimeString(locale, {
    hour: 'numeric',
    minute: '2-digit',
    timeZone,
  });
  return `${day} ${time}`;
};

/** "Sun 4:00 PM – 5:30 PM": with the end, when the length matters */
export const openingRangeLabel = (
  opening: TutorOpening,
  locale: string,
  timeZone: string | undefined = shownZone(),
) => {
  const end = new Date(
    Date.parse(opening.next_start) + opening.duration_minutes * 60_000,
  );
  const until = end.toLocaleTimeString(locale, {
    hour: 'numeric',
    minute: '2-digit',
    timeZone,
  });
  return `${openingLabel(opening, locale, timeZone)} – ${until}`;
};

/** The picked times in weekly order (Sunday first) in the viewer's time zone */
export const inWeekOrder = <T extends TutorOpening>(
  picked: T[],
  timeZone?: string,
): T[] =>
  groupOpeningsByDay(picked, timeZone)
    .sort((a, b) => a.weekday - b.weekday)
    .flatMap((day) => day.openings);

/** "Sun 4:00 PM · Tue 4:00 PM", in weekly order from the next starts; each
 * with its end once any of them is not an hour */
export const pickedTimesLabel = (
  picked: TutorOpening[],
  locale: string,
  timeZone?: string,
) => {
  const label = picked.every((item) => item.duration_minutes === USUAL_LENGTH)
    ? openingLabel
    : openingRangeLabel;
  return inWeekOrder(picked, timeZone)
    .map((opening) => label(opening, locale, timeZone))
    .join(' · ');
};
