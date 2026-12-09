/**
 * A moment as the reader sees it on their own clock, e.g. "Tue, 3 Nov,
 * 7:00 AM" (the locale decides the order and the punctuation).
 */
export const formatInstant = (instant: string | Date, locale: string) =>
  new Date(instant).toLocaleString(locale, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
  });
