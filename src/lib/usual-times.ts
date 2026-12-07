/**
 * A package's usual weekly times (`usual_times` on the package JSON): UTC
 * entries { wday, minute_of_day, duration_minutes }, Sunday = 0. They are
 * placed on a fixed reference week in UTC, the same one weeklyEntryLabel
 * uses, and read back in the viewer's time zone, so a UTC Saturday 23:00
 * shows as Sunday 1:00 AM in Cairo.
 */
import type { WeeklyEntry } from '../hooks/useFreezes';

/** A Sunday at midnight UTC: the week the entries are placed on */
export const WEEK_BASE = Date.UTC(2026, 10, 1);

/** The instant of a UTC weekly entry in the reference week */
export const weeklyEntryDate = (entry: WeeklyEntry) =>
  new Date(WEEK_BASE + entry.wday * 86_400_000 + entry.minute_of_day * 60_000);

/** Weekday (0 = Sunday) and minutes past midnight of an instant, in a zone */
const localSlot = (date: Date, timeZone?: string) => {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    weekday: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '';
  const weekday = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(
    get('weekday'),
  );
  return (
    weekday * 1440 + (Number(get('hour')) % 24) * 60 + Number(get('minute'))
  );
};

/** The entries in the viewer's week order: Sunday first, then by clock */
export const sortUsualTimes = <T extends WeeklyEntry>(
  pattern: T[],
  timeZone?: string,
): T[] =>
  [...pattern].sort(
    (a, b) =>
      localSlot(weeklyEntryDate(a), timeZone) -
      localSlot(weeklyEntryDate(b), timeZone),
  );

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
  const times = sortUsualTimes(pattern, timeZone)
    .map((entry) => usualTimeLabel(entry, locale, timeZone))
    .join(' · ');
  const lengths = Array.from(new Set(pattern.map((e) => e.duration_minutes)));
  return lengths.length === 1
    ? `${times} (${minutesLabel(lengths[0])})`
    : times;
};

/** How many weekly times the family may pick for a package: 1 to 3 */
export const WEEKLY_COUNTS = [1, 2, 3] as const;
