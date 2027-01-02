import { onClock } from './clock';

/**
 * A moment as the reader sees it on their own clock, e.g. "Tue, 3 Nov,
 * 7:00 AM" (the locale decides the order and the punctuation).
 */
export const formatInstant = (instant: string | Date, locale: string) =>
  new Date(instant).toLocaleString(
    locale,
    onClock({
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      hour: 'numeric',
      minute: '2-digit',
    }),
  );

/** Its time alone, e.g. "7:00 AM" */
export const formatTime = (instant: string | Date, locale: string) =>
  new Date(instant).toLocaleTimeString(
    locale,
    onClock({ hour: 'numeric', minute: '2-digit' }),
  );

/** A yyyy-mm-dd as the reader's calendar writes it, e.g. "Tue, 3 Nov" */
export const formatDay = (day: string, locale: string) =>
  new Date(`${day}T12:00:00`).toLocaleDateString(locale, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  });
