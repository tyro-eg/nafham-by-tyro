import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { get, patch, post } from '../assets/utils/api';
import { queryKeys } from '../lib/queryKeys';
import { refreshCounters } from '../lib/refresh-counters';
import type { Package } from '../assets/types';
import type { WeeklyEntry } from './useFreezes';
import { weeklyEntryDate } from '../lib/usual-times';
import type { TutorOpening } from '../modules/buy/pick-times';
import type {
  ChangeHeaders,
  ProposerRole,
  RequestBox,
  RequestTab,
} from './useSessionChanges';
import { onClock } from '../lib/clock';
import { formatTime } from '../lib/format-instant';

/**
 * Changing a package's weekly times by proposal: one side picks new weekly
 * times from the tutor's recurring openings, the other approves, and the
 * future lessons are rebooked on the new pattern (ScheduleChangeRequest,
 * ScheduleChanges::*). Hooks stay silent; components surface errors.
 */
/** A weekly time the tutor is open for (GET /tutors/:id/weekly_openings) */
export interface WeeklyOpening extends WeeklyEntry {
  open_weeks: number;
  published_weeks: number;
  held_for_student: boolean;
}

export type ScheduleChangeStatus =
  | 'pending'
  | 'approved'
  | 'declined'
  | 'expired'
  | 'withdrawn';

/** A change of a package's weekly times, or a new student's first weekly
 * times picked when buying (sent to the tutor after payment) */
export type ScheduleChangeKind = 'change' | 'first_times';

export interface ScheduleChangeRequest {
  id: number;
  slug: string;
  /** Older API responses leave it out: a change */
  kind?: ScheduleChangeKind;
  status: ScheduleChangeStatus;
  proposer_role: ProposerRole;
  pattern: WeeklyEntry[];
  previous_pattern: WeeklyEntry[];
  effective_from: string;
  time_zone?: string | null;
  note?: string | null;
  decline_reason?: string | null;
  expires_at: string;
  responded_at?: string | null;
  booked_session_ids: number[];
  cancelled_session_ids: number[];
  /** First times nothing is booked on yet: waiting for the tutor's yes,
   * or our team's, with no deadline */
  asked?: boolean;
  /** First times: when the lessons start that the tutor still has to confirm */
  short_notice_starts?: string[];
  conflicts_count: number;
  created_at: string;
  answerable: boolean;
  proposed_by: { id: number; first_name: string; type: string };
  mine: boolean;
  can_answer: boolean;
  can_withdraw: boolean;
  package: Package;
}

const invalidate = (queryClient: ReturnType<typeof useQueryClient>) => {
  queryClient.invalidateQueries({ queryKey: queryKeys.packages.all });
  queryClient.invalidateQueries({ queryKey: queryKeys.sessions.all });
  queryClient.invalidateQueries({ queryKey: queryKeys.calendar.all });
  queryClient.invalidateQueries({ queryKey: queryKeys.scheduleChanges.all });
  // New weekly times cancel lessons, and with them the proposals to move them
  queryClient.invalidateQueries({ queryKey: queryKeys.rescheduleRequests.all });
  refreshCounters(queryClient);
};

/** A time a package's lessons can move to, marked when the student is busy then */
export interface ChangeOpening extends WeeklyOpening {
  /** "Biology with Reem Ossama": the student's other lesson then, or null */
  student_busy: string | null;
  /** The longest lesson that can start then, in minutes */
  max_minutes?: number;
  /** What stops it being longer */
  limited_by?: 'tutor' | 'student' | 'hours' | 'length';
}

/**
 * The tutor's weekly times a package's lessons can move to, for its
 * student (GET /packages/:id/schedule_change_requests/openings): what the
 * proposal is checked against, unlike the tutor's own list
 */
export function useChangeOpenings(
  packageId: number,
  durationMinutes: number,
  headers?: ChangeHeaders,
) {
  return useQuery({
    queryKey: queryKeys.scheduleChanges.openings(packageId, durationMinutes),
    queryFn: async () => {
      const response = await get(
        `/packages/${packageId}/schedule_change_requests/openings`,
        {
          params: { duration_minutes: durationMinutes },
          config: headers ? { headers } : {},
        },
      );
      return (response.data.data || []) as ChangeOpening[];
    },
    enabled: packageId > 0 && durationMinutes > 0,
    staleTime: 60 * 1000,
  });
}

/** POST /packages/:id/schedule_change_requests */
export function useProposeScheduleChange() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: {
      packageId: number;
      pattern: WeeklyEntry[];
      effective_from: string;
      time_zone: string;
      note?: string;
      headers?: ChangeHeaders;
    }) => {
      const response = await post(
        `/packages/${input.packageId}/schedule_change_requests`,
        {
          pattern: input.pattern,
          effective_from: input.effective_from,
          time_zone: input.time_zone,
          note: input.note?.trim() || undefined,
        },
        input.headers ? { headers: input.headers } : {},
      );
      return response.data.data as ScheduleChangeRequest;
    },
    // The window says why it was refused, not the site's own error message
    onError: () => undefined,
    // Refused too: a time may have been taken since the list was read
    onSettled: () => invalidate(queryClient),
  });
}

/**
 * The package tutor's open weekly starts for this student, any day (G.2):
 * Cairo-based entries with their next start, for a package that has no
 * weekly times yet (GET /packages/:id/weekly_openings)
 */
/** renewal: hours used up, the times are picked to renew with (no-room, 17 Dec 2026) */
export function usePackageWeeklyOpenings(
  packageId: number,
  enabled = true,
  renewal = false,
) {
  return useQuery({
    queryKey: [...queryKeys.packages.weeklyOpenings(packageId), renewal],
    queryFn: async () => {
      const response = await get(
        `/packages/${packageId}/weekly_openings${renewal ? '?renewal=1' : ''}`,
      );
      return (response.data.data || []) as TutorOpening[];
    },
    enabled: enabled && packageId > 0,
    staleTime: 30 * 1000,
  });
}

/**
 * The family sets a package's first weekly times (POST
 * /packages/:id/first_times): sent to the tutor to accept, the times kept
 * for the student meanwhile. The pattern goes as received (Cairo entries).
 */
export function useSetFirstTimes() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: {
      packageId: number;
      pattern: WeeklyEntry[];
    }) => {
      const response = await post(`/packages/${input.packageId}/first_times`, {
        pattern: input.pattern,
      });
      return response.data.data as Package;
    },
    // The window says why it was refused, not the site's own error message
    onError: () => undefined,
    // Refused too: a time may have been taken since the list was read
    onSettled: () => invalidate(queryClient),
  });
}

export function useScheduleChangeRequests(
  box: RequestBox,
  tab: RequestTab,
  enabled = true,
) {
  return useQuery({
    queryKey: queryKeys.scheduleChanges.list(box, tab),
    queryFn: async () => {
      const response = await get('/schedule_change_requests', {
        params: { box, status: tab, per_page: 50 },
      });
      return (response.data.data || []) as ScheduleChangeRequest[];
    },
    enabled,
    refetchInterval: 60 * 1000,
    refetchIntervalInBackground: false,
  });
}

/** Approve the new weekly times (the lessons move), or decline them */
export function useAnswerScheduleChange() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: {
      requestId: number;
      answer: 'approve' | 'decline';
      reason?: string;
    }) => {
      const response =
        input.answer === 'approve'
          ? await patch(
              `/schedule_change_requests/${input.requestId}/approve`,
              {},
            )
          : await patch(
              `/schedule_change_requests/${input.requestId}/decline`,
              { reason: input.reason?.trim() || undefined },
            );
      return response.data.data as ScheduleChangeRequest;
    },
    // Refused: it may be closed already
    onSettled: () => invalidate(queryClient),
  });
}

export function useWithdrawScheduleChange() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (requestId: number) => {
      const response = await patch(
        `/schedule_change_requests/${requestId}/withdraw`,
        {},
      );
      return response.data.data as ScheduleChangeRequest;
    },
    // Refused: it may be closed already
    onSettled: () => invalidate(queryClient),
  });
}

/** "Mon 7:00 PM" for a weekly entry, shown in the viewer's own time zone */
export const weeklyEntryLabel = (
  entry: WeeklyEntry,
  locale: string,
  long = false,
) => {
  // This week in UTC, as the backend works the entries out (WeeklyTime.to_utc)
  const date = weeklyEntryDate(entry);
  const day = date.toLocaleDateString(
    locale,
    onClock({ weekday: long ? 'long' : 'short' }),
  );
  return `${day} ${formatTime(date, locale)}`;
};

/** "Mon 7:00 PM · Wed 7:00 PM (60 min)"; different lengths each say theirs */
export const weeklyPatternLabel = (
  pattern: WeeklyEntry[],
  locale: string,
  minutesLabel: (minutes: number) => string,
) => {
  if (!pattern.length) return '';
  const length = (entry: WeeklyEntry) =>
    ` (${minutesLabel(entry.duration_minutes)})`;
  const same = new Set(pattern.map((e) => e.duration_minutes)).size === 1;
  const times = pattern.map(
    (entry) => `${weeklyEntryLabel(entry, locale)}${same ? '' : length(entry)}`,
  );
  return `${times.join(' · ')}${same ? length(pattern[0]) : ''}`;
};
