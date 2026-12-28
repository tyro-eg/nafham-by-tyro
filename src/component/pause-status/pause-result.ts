import type { PackageFreeze } from '../../hooks/useFreezes';

/** Sessions named one by one; the others are counted */
export const TIMES_SHOWN = 4;

export type PauseResultLine =
  | { key: 'BACK' | 'NOT_BACK'; times: string[]; more: number }
  | { key: 'UNCHANGED' }
  | { key: 'NEW_TIMES' };

const named = (key: 'BACK' | 'NOT_BACK', times: string[]): PauseResultLine => ({
  key,
  times: times.slice(0, TIMES_SHOWN),
  more: Math.max(0, times.length - TIMES_SHOWN),
});

/**
 * What a pause that is over or called off left behind: the sessions booked
 * again at their usual times first, then those whose time was taken. Called
 * off without having taken a session, nothing changes; over 14 days with
 * nothing booked again, new times are needed.
 */
export const pauseResult = (
  pause: Pick<
    PackageFreeze,
    | 'status'
    | 'hold_mode'
    | 'cancelled_session_ids'
    | 'rebooked_times'
    | 'unbooked_times'
  >,
): PauseResultLine[] => {
  if (pause.status !== 'cancelled' && pause.status !== 'ended') return [];
  const back = pause.rebooked_times ?? [];
  const lost = pause.unbooked_times ?? [];
  const lines: PauseResultLine[] = [];
  if (back.length) lines.push(named('BACK', back));
  if (lost.length) lines.push(named('NOT_BACK', lost));
  if (lines.length) return lines;
  if (pause.status === 'cancelled' && pause.cancelled_session_ids.length === 0)
    return [{ key: 'UNCHANGED' }];
  return pause.hold_mode === 'released' ? [{ key: 'NEW_TIMES' }] : [];
};
