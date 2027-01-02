import { useTranslation } from 'react-i18next';

import type { TutorOpening } from '../../modules/buy/pick-times';
import { onClock } from '../../lib/clock';

type Instant = string | number | Date;

/** Days and times as the week planner writes them, on the viewer's clock */
export const usePlannerLabels = () => {
  const { i18n } = useTranslation();
  const locale = `${i18n.language}-u-nu-latn`;

  const dayName = (instant: Instant, weekday: 'long' | 'short') =>
    new Date(instant).toLocaleDateString(locale, onClock({ weekday }));
  const timeParts = (instant: Instant) =>
    new Intl.DateTimeFormat(
      locale,
      onClock({ hour: 'numeric', minute: '2-digit' }),
    ).formatToParts(new Date(instant));
  const timeOf = (instant: Instant) =>
    timeParts(instant)
      .map((part) => part.value)
      .join('');
  /** Without AM or PM: the part of the day above it says which */
  const shortTime = (instant: Instant) =>
    timeParts(instant)
      .filter((part) => part.type !== 'dayPeriod')
      .map((part) => part.value)
      .join('')
      .trim();
  const endOf = (time: TutorOpening) =>
    Date.parse(time.next_start) + time.duration_minutes * 60_000;
  const rangeOf = (time: TutorOpening) =>
    `${timeOf(time.next_start)} – ${timeOf(endOf(time))}`;

  return { dayName, timeOf, shortTime, endOf, rangeOf };
};
