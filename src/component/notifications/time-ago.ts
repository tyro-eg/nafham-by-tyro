import { formatInstant } from '../../lib/format-instant';

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/** "5 minutes ago", "yesterday"; past a week the day and time itself */
export const timeAgo = (
  instant: string,
  locale: string,
  now: Date = new Date(),
): string => {
  const passed = Math.max(0, now.getTime() - new Date(instant).getTime());
  if (passed >= 7 * DAY) return formatInstant(instant, locale);
  const words = new Intl.RelativeTimeFormat(locale, { numeric: 'auto' });
  if (passed < MINUTE) return words.format(0, 'second');
  if (passed < HOUR)
    return words.format(-Math.floor(passed / MINUTE), 'minute');
  if (passed < DAY) return words.format(-Math.floor(passed / HOUR), 'hour');
  return words.format(-Math.floor(passed / DAY), 'day');
};
