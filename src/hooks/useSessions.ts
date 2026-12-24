import {
  keepPreviousData,
  useQuery,
  useInfiniteQuery,
} from '@tanstack/react-query';
import { get } from '../assets/utils/api';
import { queryKeys, SessionFilters } from '../lib/queryKeys';
import { SessionType } from '../assets/types';

/** How often session lists re-read the server while the tab is visible */
export const LIVE_REFRESH_MS = 30_000;

/** The filters as the server takes them: only the ones that are set */
export const sessionParams = (filters: SessionFilters = {}) => {
  const {
    status,
    tutor_id,
    student_id,
    family_id,
    grade_subject_id,
    starts_from,
    starts_before,
  } = filters;
  return Object.fromEntries(
    Object.entries({
      status: status === 'all' ? undefined : status,
      tutor_id,
      student_id,
      family_id,
      grade_subject_id,
      starts_from,
      starts_before,
    }).filter(([, value]) => !!value),
  );
};

/**
 * Fetch paginated sessions
 */
export function useSessions(
  pageNumber: number = 1,
  pageSize: number = 10,
  filters?: SessionFilters,
) {
  return useQuery({
    queryKey: queryKeys.sessions.list({ pageNumber, pageSize, ...filters }),
    queryFn: async () => {
      const response = await get(`/sessions`, {
        params: {
          per_page: pageSize,
          page: pageNumber,
          ...sessionParams(filters),
        },
      });
      return {
        data: (response.data.data || response.data) as SessionType[],
        pagination: response.headers,
      };
    },
    // Sessions open, close and get their meeting link on the server's clock
    refetchInterval: LIVE_REFRESH_MS,
    refetchIntervalInBackground: false,
  });
}

/**
 * Infinite scroll sessions with filters
 *
 * @param pageSize - Number of items per page
 * @param filters - Optional filters (see SessionFilters)
 */
export function useInfiniteSessions(
  pageSize: number = 10,
  filters?: SessionFilters,
) {
  return useInfiniteQuery({
    queryKey: queryKeys.sessions.infinite(filters),
    queryFn: async ({ pageParam = 1 }) => {
      const response = await get(`/sessions`, {
        params: {
          per_page: pageSize,
          page: pageParam,
          ...sessionParams(filters),
        },
      });
      return {
        data: (response.data.data || response.data) as SessionType[],
        pagination: response.headers,
        currentPage: pageParam,
      };
    },
    getNextPageParam: (lastPage) => {
      const currentPage = Number(lastPage.pagination['current-page']);
      const totalPages = Number(lastPage.pagination['total-pages']);

      // If current page is less than total pages, fetch next page
      const hasMore = currentPage < totalPages;
      return hasMore ? currentPage + 1 : undefined;
    },
    initialPageParam: 1,
    refetchInterval: LIVE_REFRESH_MS,
    refetchIntervalInBackground: false,
  });
}

/** How many sessions each tab of a tutor's list holds */
export interface SessionCounts {
  upcoming: number;
  completed: number;
  missed: number;
  cancelled: number;
  all: number;
}

/** The counts under the list's own filters, whatever its status */
export function useSessionCounts(filters: SessionFilters) {
  const params = sessionParams({ ...filters, status: undefined });
  return useQuery({
    queryKey: [...queryKeys.sessions.all, 'counts', params] as const,
    queryFn: async () => {
      const response = await get(`/sessions/counts`, { params });
      return response.data.data as SessionCounts;
    },
    // The old numbers stay until the new ones are in, instead of blinking
    placeholderData: keepPreviousData,
    refetchInterval: LIVE_REFRESH_MS,
    refetchIntervalInBackground: false,
  });
}

// Cancelling and moving a session live in useSessionChanges (PATCH
// /sessions/:id/cancel and the move proposals); for anything those don't
// allow, families send a session request (useSessionRequests) and the back
// office does it. Free trials are trial requests (useTrialRequests).

/**
 * The reasons a booking was refused, as the backend states them, one per
 * entry (empty when the response names none)
 */
export const bookingErrorList = (error: unknown): string[] => {
  const data = (error as { response?: { data?: unknown } })?.response?.data;
  if (data && typeof data === 'object') {
    const errors = (data as { errors?: unknown }).errors;
    if (Array.isArray(errors) && errors.length) return errors.map(String);
    const message = (data as { error?: unknown }).error;
    if (typeof message === 'string') return [message];
  }
  return [];
};

/**
 * The reasons a booking was refused, as the backend states them
 */
export const bookingErrorMessage = (
  error: unknown,
  fallback: string,
): string => {
  const data = (error as { response?: { data?: unknown } })?.response?.data;
  if (data && typeof data === 'object') {
    const errors = (data as { errors?: unknown }).errors;
    if (Array.isArray(errors) && errors.length) return errors.join(' ');
    const message = (data as { error?: unknown }).error;
    if (typeof message === 'string') return message;
  }
  return fallback;
};
/** The server hands out at most 100 rows a page */
const LIVE_PAGE_SIZE = 100;

/** Totals the server adds up for the home pages and My Students */
export interface SessionSummary {
  totals: {
    completed: number;
    missed: number;
    cancelled: number;
    /** Real length of every completed session, in hours */
    hours_completed: number;
    hours_this_month: number;
  };
  /** Completed hours for the last 8 weeks, Monday first, this week last */
  weeks: { start: string; hours: number }[];
  /** Completed hours by course, most first */
  subjects: { course: string; hours: number }[];
  /** A tutor's students only */
  students?: SummaryStudent[];
}

export interface SummaryStudent {
  id: number;
  first_name: string;
  last_name: string;
  email?: string;
  /** The student's family and the parent's name; none for an adult student */
  family_id?: number | null;
  parent_name?: string | null;
  /** Full course names ("IGCSE - G10 - Math") */
  courses: string[];
  completed: number;
  hours: number;
  next_session_at: string | null;
  last_session_at: string | null;
  /** Full course name of the last completed session */
  last_course: string | null;
}

const browserZone = () => {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone;
  } catch {
    return undefined;
  }
};

/**
 * The viewer's totals in one small answer (GET /sessions/summary). These used
 * to be added up here from every session, 100 a page: slow for a tutor with
 * thousands, half-counted while loading, and cut at 5,000.
 */
export function useSessionSummary(enabled = true) {
  return useQuery({
    queryKey: [...queryKeys.sessions.all, 'summary'] as const,
    enabled,
    queryFn: async () => {
      const response = await get(`/sessions/summary`, {
        params: { zone: browserZone() },
      });
      return response.data as SessionSummary;
    },
    staleTime: 3 * 60 * 1000,
    refetchInterval: 3 * 60 * 1000,
    refetchIntervalInBackground: false,
  });
}

/**
 * The first 100 sessions, nearest first, kept live (every 30 s) so the
 * schedule, countdowns and Join buttons stay fresh. Totals come from
 * `useSessionSummary`. Same shape as `useSessions`.
 */
export function useSessionHistory() {
  return useSessions(1, LIVE_PAGE_SIZE);
}
