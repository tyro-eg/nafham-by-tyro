/**
 * How long until a session, rounded to one unit. The session card and the
 * "Next session" box share it: one said 5 days while the other said 6.
 */
export interface TimeUntil {
  /** The end of the MYSESSIONS.MAIN.CARD.RELATIVE_* text to show */
  unit: 'MINUTES' | 'HOURS' | 'DAYS';
  count: number;
}

export const timeUntil = (start: Date, now: Date): TimeUntil => {
  const minutes = Math.max(
    0,
    Math.round((start.getTime() - now.getTime()) / 60_000),
  );
  if (minutes < 60) return { unit: 'MINUTES', count: minutes };
  const hours = Math.round(minutes / 60);
  if (hours < 24) return { unit: 'HOURS', count: hours };
  return { unit: 'DAYS', count: Math.round(minutes / (24 * 60)) };
};
