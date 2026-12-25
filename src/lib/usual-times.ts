/**
 * A package's usual weekly times (`usual_times` on the package JSON): UTC
 * entries { wday, minute_of_day, duration_minutes }, Sunday = 0. The backend
 * works them out for the current week (WeeklyTime.to_utc), so they are
 * placed on this week in UTC and read back in the viewer's time zone: a UTC
 * Saturday 23:00 shows as Sunday 1:00 AM in Cairo, and a viewer whose clocks
 * change sees this week's hour, not one from another season.
 */
import type { WeeklyEntry } from '../hooks/useFreezes';

const DAY_MS = 86_400_000;

/** Sunday at midnight UTC of the week `now` falls in */
export const weekBaseOf = (now: Date = new Date()) => {
  const midnight = Date.UTC(
    now.getUTCFullYear(),
    now.getUTCMonth(),
    now.getUTCDate(),
  );
  return midnight - now.getUTCDay() * DAY_MS;
};

/** The instant of a UTC weekly entry in the week of `now` */
export const weeklyEntryDate = (entry: WeeklyEntry, now: Date = new Date()) =>
  new Date(
    weekBaseOf(now) + entry.wday * DAY_MS + entry.minute_of_day * 60_000,
  );

/** Weekday (0 = Sunday) and minutes past midnight of an instant, in a zone */
export const localParts = (instant: Date | string, timeZone?: string) => {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    weekday: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(new Date(instant));
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '';
  const weekday = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(
    get('weekday'),
  );
  const minutes = (Number(get('hour')) % 24) * 60 + Number(get('minute'));
  return { weekday, minutes };
};

/** Minutes into the viewer's week (Sunday 0:00 = 0) of a UTC weekly entry */
const localSlot = (entry: WeeklyEntry, timeZone?: string) => {
  const { weekday, minutes } = localParts(weeklyEntryDate(entry), timeZone);
  return weekday * 1440 + minutes;
};

/** The entries in the viewer's week order: Sunday first, then by clock */
export const sortUsualTimes = <T extends WeeklyEntry>(
  pattern: T[],
  timeZone?: string,
): T[] =>
  [...pattern].sort((a, b) => localSlot(a, timeZone) - localSlot(b, timeZone));

/** "Sun 6:00 PM", in the viewer's time zone */
export const usualTimeLabel = (
  entry: WeeklyEntry,
  locale: string,
  timeZone?: string,
) => {
  const date = weeklyEntryDate(entry);
  const day = date.toLocaleDateString(locale, { weekday: 'short', timeZone });
  const time = date.toLocaleTimeString(locale, {
    hour: 'numeric',
    minute: '2-digit',
    timeZone,
  });
  return `${day} ${time}`;
};

/** "Sun 6:00 PM · Tue 6:00 PM": every weekly time in week order */
export const usualTimesList = (
  pattern: WeeklyEntry[],
  locale: string,
  timeZone?: string,
) =>
  sortUsualTimes(pattern, timeZone)
    .map((entry) => usualTimeLabel(entry, locale, timeZone))
    .join(' · ');

/**
 * "Sun 6:00 PM · Tue 6:00 PM (60 min)": every weekly time in week order,
 * with the lesson length when they all share one. Empty for no times.
 */
export const usualTimesLabel = (
  pattern: WeeklyEntry[] | null | undefined,
  locale: string,
  minutesLabel: (minutes: number) => string,
  timeZone?: string,
) => {
  if (!pattern?.length) return '';
  const times = usualTimesList(pattern, locale, timeZone);
  const lengths = Array.from(new Set(pattern.map((e) => e.duration_minutes)));
  return lengths.length === 1
    ? `${times} (${minutesLabel(lengths[0])})`
    : times;
};

/** How many weekly times the family may pick for a course, as the
 * server allows (Purchases::PickedTimes::MAX, 5 since 26 Dec 2026) */
export const WEEKLY_COUNTS = [1, 2, 3, 4, 5] as const;
