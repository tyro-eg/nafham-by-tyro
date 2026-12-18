/**
 * What the tutor's free weekly times say after a hold took the usual times
 * (no-room, 17 Dec 2026). Only an answer with no time in it means the tutor
 * is fully booked: a failed look is an error to retry, never "full".
 */
export type OpeningsState = 'loading' | 'error' | 'full' | 'free';

export const openingsState = (query: {
  isSuccess: boolean;
  isError: boolean;
  data?: readonly unknown[];
}): OpeningsState => {
  if (query.isSuccess) return (query.data?.length ?? 0) === 0 ? 'full' : 'free';
  if (query.isError) return 'error';
  return 'loading';
};

/** The tutor has some free times, but fewer than the times a week asked for */
export const tooFewTimes = (free: number, perWeek: number): boolean =>
  free > 0 && free < perWeek;
