import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { get, patch, post } from '../assets/utils/api';
import { queryKeys } from '../lib/queryKeys';
import { refreshCounters } from '../lib/refresh-counters';
import type { Package } from '../assets/types';
import type { ChangeHeaders } from './useSessionChanges';

/**
 * Pausing a package: the family pauses lessons for one week to two months;
 * the lessons inside the window are cancelled with their hours back. Up to
 * 14 days the usual weekly times stay the student's and are booked again on
 * return; longer, they are released and every lesson from the first day on
 * is cancelled, which the family must confirm (release_times)
 * (PackageFreeze, Freezes::*). Hooks stay silent; components surface errors.
 */
export const FREEZE_REASONS = [
  'travel',
  'exams',
  'illness',
  'financial',
  'other',
] as const;
export type FreezeReason = (typeof FREEZE_REASONS)[number];

export type FreezeStatus = 'scheduled' | 'active' | 'ended' | 'cancelled';

/** kept: the usual times stay the student's; released: over 14 days */
export type FreezeHoldMode = 'kept' | 'released' | 'legacy';

/** One weekly time, as SlotHold.pattern stores it (UTC) */
export interface WeeklyEntry {
  wday: number;
  minute_of_day: number;
  duration_minutes: number;
}

/** A pause as the family and the tutor see it (PackageFreezeBlueprint) */
export interface PackageFreeze {
  id: number;
  slug: string;
  status: FreezeStatus;
  starts_on: string;
  ends_on: string;
  resumes_on: string;
  days: number;
  reason?: FreezeReason | null;
  note?: string | null;
  cancelled_session_ids: number[];
  held_times: WeeklyEntry[];
  rebooked_session_ids: number[];
  /** What ending or calling it off booked again, and what it could not */
  rebooked_times?: string[];
  unbooked_times?: string[];
  /** ... for want of hours, not of a free time */
  unpaid_times?: string[];
  lent_times?: string[];
  unbooked_count: number;
  ended_at?: string | null;
  created_at: string;
  hold_mode?: FreezeHoldMode;
  can_end: boolean;
  can_cancel: boolean;
  package: Package;
}

/** The limits of a pause and what these dates would cancel (GET freeze_options) */
export interface FreezeOptions {
  earliest_start: string;
  min_days: number;
  max_days: number;
  /** Longer than this releases the usual times */
  hold_max_days?: number;
  /** What the chosen dates would do with the usual times */
  hold_mode?: FreezeHoldMode | null;
  reasons: FreezeReason[];
  weekly_pattern: WeeklyEntry[];
  current_freeze: PackageFreeze | null;
  lessons: { id: number; start_time: string; end_time: string }[];
}

/** Ahead or running: it can still be called off or ended */
export const isCurrentPause = ({ status }: Pick<PackageFreeze, 'status'>) =>
  status === 'scheduled' || status === 'active';

/** Also after a refusal: what is on screen was out of date (the component says
 *  why, so the general error pop-up stays away) */
const invalidate = (queryClient: ReturnType<typeof useQueryClient>) => {
  queryClient.invalidateQueries({ queryKey: queryKeys.packages.all });
  queryClient.invalidateQueries({ queryKey: queryKeys.sessions.all });
  queryClient.invalidateQueries({ queryKey: queryKeys.calendar.all });
  queryClient.invalidateQueries({ queryKey: queryKeys.freezes.all });
  refreshCounters(queryClient);
};

export function useFreezeOptions(
  packageId: number | undefined,
  range: { starts_on?: string; ends_on?: string },
  enabled = true,
  headers?: ChangeHeaders,
) {
  return useQuery({
    queryKey: queryKeys.packages.freezeOptions(packageId ?? 0, range),
    queryFn: async () => {
      const response = await get(`/packages/${packageId}/freeze_options`, {
        params: range,
        config: headers ? { headers } : {},
      });
      return response.data.data as FreezeOptions;
    },
    enabled: enabled && !!packageId,
  });
}

/** POST /packages/:id/freezes */
export function useCreateFreeze() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: {
      packageId: number;
      starts_on: string;
      ends_on: string;
      reason: FreezeReason;
      note?: string;
      /** The family confirmed a pause over 14 days releases the times */
      release_times?: boolean;
      headers?: ChangeHeaders;
    }) => {
      const response = await post(
        `/packages/${input.packageId}/freezes`,
        {
          starts_on: input.starts_on,
          ends_on: input.ends_on,
          reason: input.reason,
          note: input.note?.trim() || undefined,
          release_times: input.release_times || undefined,
        },
        input.headers ? { headers: input.headers } : {},
      );
      return response.data.data as PackageFreeze;
    },
    onSuccess: () => invalidate(queryClient),
    onError: () => invalidate(queryClient),
  });
}

/** The pauses on the viewer's packages (both sides), the current ones first */
export function useFreezes(enabled = true) {
  return useQuery({
    queryKey: queryKeys.freezes.list(),
    queryFn: async () => {
      const response = await get('/freezes', { params: { per_page: 50 } });
      return (response.data.data || []) as PackageFreeze[];
    },
    enabled,
  });
}

/** A parent acts for the package's child (X-Child-Id), whichever child the
 *  page shows: on "All children" the backend would otherwise see the parent,
 *  and only the student side may pause */
export const childHeaders = (
  viewerType: string | undefined,
  studentId: number | undefined,
): ChangeHeaders =>
  viewerType === 'Parent' && studentId
    ? { 'X-Child-Id': String(studentId) }
    : undefined;

/** PATCH /freezes/:id/end: back to lessons now */
export function useEndFreeze() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: {
      freezeId: number;
      headers?: ChangeHeaders;
    }) => {
      const response = await patch(
        `/freezes/${input.freezeId}/end`,
        {},
        input.headers ? { headers: input.headers } : {},
      );
      return response.data.data as PackageFreeze;
    },
    onSuccess: () => invalidate(queryClient),
    onError: () => invalidate(queryClient),
  });
}

/** PATCH /freezes/:id/cancel: a pause that has not started is called off */
export function useCancelFreeze() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: {
      freezeId: number;
      headers?: ChangeHeaders;
    }) => {
      const response = await patch(
        `/freezes/${input.freezeId}/cancel`,
        {},
        input.headers ? { headers: input.headers } : {},
      );
      return response.data.data as PackageFreeze;
    },
    onSuccess: () => invalidate(queryClient),
    onError: () => invalidate(queryClient),
  });
}
