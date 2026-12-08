/**
 * Picking a tutor's exact weekly times in the buy wizard. The tutor list
 * (GET /purchases/tutors) gives each tutor's `openings` inside the payer's
 * weekly range: a weekly time as the backend keeps it (wday, minute of day
 * and length, in Cairo time) with its next start (ISO 8601). The page shows
 * them from `next_start` in the browser's time zone and sends back the
 * Cairo entries untouched, as the line's `pattern`.
 */
import type { WeeklyEntry } from '../../hooks/useFreezes';

/** One weekly time the tutor is open for, inside the payer's range */
export interface TutorOpening extends WeeklyEntry {
  next_start: string;
}

const WEEK_MINUTES = 7 * 24 * 60;

/** The entry as the payment wants it: Cairo-based, exactly as received */
export const toWeeklyEntry = (opening: WeeklyEntry): WeeklyEntry => ({
  wday: opening.wday,
  minute_of_day: opening.minute_of_day,
  duration_minutes: opening.duration_minutes,
});

/** The same weekly time, whatever its next start */
export const openingKey = (opening: WeeklyEntry) =>
  `${opening.wday}-${opening.minute_of_day}-${opening.duration_minutes}`;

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
export const togglePick = <T extends WeeklyEntry>(
  picked: T[],
  opening: T,
  required: number,
): T[] => {
  if (isPicked(picked, opening)) {
    return picked.filter((item) => openingKey(item) !== openingKey(opening));
  }
  if (required === 1) return [opening];
  if (!canPick(picked, opening, required)) return picked;
  return [...picked, opening];
};

/** The line's `pattern`: Cairo entries, as received, in weekly order */
export const toPattern = (picked: WeeklyEntry[]): WeeklyEntry[] =>
  picked
    .map(toWeeklyEntry)
    .sort((a, b) => a.wday - b.wday || a.minute_of_day - b.minute_of_day);

/** Weekday (0 = Sunday) and minutes past midnight of an instant, in a zone */
export const localParts = (iso: string, timeZone?: string) => {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    weekday: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(new Date(iso));
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '';
  const weekday = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(
    get('weekday'),
  );
  const minutes = (Number(get('hour')) % 24) * 60 + Number(get('minute'));
  return { weekday, minutes };
};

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
  timeZone?: string,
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

/** "Sun 4:00 PM · Tue 4:00 PM", in weekly order from the next starts */
export const pickedTimesLabel = (
  picked: TutorOpening[],
  locale: string,
  timeZone?: string,
) =>
  groupOpeningsByDay(picked, timeZone)
    .sort((a, b) => a.weekday - b.weekday)
    .flatMap((day) => day.openings)
    .map((opening) => openingLabel(opening, locale, timeZone))
    .join(' · ');
