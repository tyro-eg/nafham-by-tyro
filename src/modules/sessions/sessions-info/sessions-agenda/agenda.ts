import {
  addDays,
  differenceInCalendarDays,
  differenceInCalendarWeeks,
  startOfDay,
  startOfWeek,
} from 'date-fns';

export interface AgendaDay<T> {
  date: Date;
  /** Days from today: 0 today, 1 tomorrow, -1 yesterday */
  offset: number;
  sessions: T[];
}

export interface AgendaWeek<T> {
  /** Weeks from this one, Sunday to Saturday */
  offset: number;
  from: Date;
  to: Date;
  count: number;
  days: AgendaDay<T>[];
}

/**
 * Sessions by week, then day. The server's order of weeks is kept (soonest
 * first, or latest first once over); a week's days run forward, or backward
 * when all of it is over. Within a day it is always clock order.
 */
export const agendaWeeks = <T extends { start_time: string }>(
  sessions: T[],
  now: Date,
): AgendaWeek<T>[] => {
  const weeks = new Map<number, AgendaWeek<T>>();
  sessions.forEach((session) => {
    const start = new Date(session.start_time);
    const offset = differenceInCalendarWeeks(start, now);
    let week = weeks.get(offset);
    if (!week) {
      const from = startOfWeek(start);
      week = { offset, from, to: addDays(from, 6), count: 0, days: [] };
      weeks.set(offset, week);
    }
    const dayOffset = differenceInCalendarDays(start, now);
    let day = week.days.find((d) => d.offset === dayOffset);
    if (!day) {
      day = { date: startOfDay(start), offset: dayOffset, sessions: [] };
      week.days.push(day);
    }
    day.sessions.push(session);
    week.count += 1;
  });

  const time = (session: T) => new Date(session.start_time).getTime();
  weeks.forEach((week) => {
    const over = week.days.every((day) =>
      day.sessions.every((s) => new Date(s.start_time) < now),
    );
    week.days.sort((a, b) => (a.offset - b.offset) * (over ? -1 : 1));
    week.days.forEach((day) => day.sessions.sort((a, b) => time(a) - time(b)));
  });
  return [...weeks.values()];
};

/** "This week", "In 3 days", "غدًا": in the viewer's language */
export const relative = (
  offset: number,
  unit: 'day' | 'week',
  locale: string,
): string => {
  const text = new Intl.RelativeTimeFormat(locale, { numeric: 'auto' }).format(
    offset,
    unit,
  );
  return text.charAt(0).toLocaleUpperCase(locale) + text.slice(1);
};
