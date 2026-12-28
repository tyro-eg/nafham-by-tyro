import type { PackageFreeze } from '../../hooks/useFreezes';

/** Sessions named one by one; the others are counted */
export const TIMES_SHOWN = 4;

export type PauseResultLine =
  | {
      key: 'BACK' | 'NOT_BACK' | 'NO_HOURS';
      times: string[];
      more: number;
      /** One of them is still to come, so something can be done about it */
      ahead: boolean;
    }
  | { key: 'UNCHANGED' }
  | { key: 'NEW_TIMES' };

const named = (
  key: 'BACK' | 'NOT_BACK' | 'NO_HOURS',
  times: string[],
  now: Date,
): PauseResultLine => ({
  key,
  times: times.slice(0, TIMES_SHOWN),
  more: Math.max(0, times.length - TIMES_SHOWN),
  ahead: times.some((time) => new Date(time) > now),
});

/**
 * What a pause that is over or called off left behind, as in the app:
 * the sessions booked again at their usual times, those whose time was taken,
 * and those there are no hours for. Called off without having taken a session,
 * nothing changes; over 14 days with nothing booked again, new times are
 * needed.
 */
export const pauseResult = (
  pause: Pick<PackageFreeze, 'status' | 'hold_mode' | 'cancelled_session_ids'> &
    Partial<PackageFreeze>,
  now = new Date(),
): PauseResultLine[] => {
  if (pause.status !== 'cancelled' && pause.status !== 'ended') return [];
  const back = pause.rebooked_times ?? [];
  const lost = pause.unbooked_times ?? [];
  const unpaid = pause.unpaid_times ?? [];
  const lines: PauseResultLine[] = [];
  if (back.length) lines.push(named('BACK', back, now));
  if (lost.length) lines.push(named('NOT_BACK', lost, now));
  if (unpaid.length) lines.push(named('NO_HOURS', unpaid, now));
  if (lines.length) return lines;
  // A pause from before 29 Dec 2026: booked again, but not said when
  if (pause.rebooked_session_ids?.length) return [];
  if (pause.status === 'cancelled' && pause.cancelled_session_ids.length === 0)
    return [{ key: 'UNCHANGED' }];
  return pause.hold_mode === 'released' ? [{ key: 'NEW_TIMES' }] : [];
};
