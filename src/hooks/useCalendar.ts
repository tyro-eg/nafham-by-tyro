import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { get, post, remove } from '../assets/utils/api';
import { queryKeys } from '../lib/queryKeys';
import { parseTimeSlotsIntoCalendarEvents } from '../assets/utils/event.utils';
import { snackActions } from '../assets/utils/toaster';
import { ApiError } from '../assets/types';

/**
 * Availability slot data structure
 */
export interface AvailabilitySlot {
  start_time: string;
  end_time: string;
  status?: 'available' | 'reserved';
}

/**
 * Fetch slots for a specific tutor within a date range
 */
export function useSlots(
  userId: number,
  from: string,
  to: string,
  enabled: boolean = true,
) {
  return useQuery({
    queryKey: queryKeys.calendar.userSlots({ userId, from, to }),
    queryFn: async () => {
      const res = await get(`/tutors/${userId}/availabilities`, {
        params: {
          'by_date_range[start_time]': from,
          'by_date_range[end_time]': to,
        },
      });
      // Ensure we have an array from the response
      const timeSlots = res.data.data || res.data || [];
      const slotsArray = Array.isArray(timeSlots) ? timeSlots : [];
      return parseTimeSlotsIntoCalendarEvents(slotsArray);
    },
    enabled: enabled && !!userId && !!from && !!to,
  });
}

/**
 * Fetch general availability
 */
export function useAvailability(params: { a: string; end_time: string }) {
  return useQuery({
    queryKey: queryKeys.calendar.availability(params),
    queryFn: async () => {
      const res = await get(`/availabilities`, { params });
      // Ensure we have an array from the response
      const timeSlots = res.data.data || res.data || [];
      const slotsArray = Array.isArray(timeSlots) ? timeSlots : [];
      return parseTimeSlotsIntoCalendarEvents(slotsArray);
    },
    enabled: !!params.a && !!params.end_time,
  });
}

/**
 * Create availability slots
 */
export function useCreateSlots() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (slots: AvailabilitySlot[]) => {
      await post(`/availabilities`, { availabilities: slots });
    },
    onSuccess: () => {
      // Invalidate all calendar queries
      queryClient.invalidateQueries({
        queryKey: queryKeys.calendar.all,
      });
      snackActions.success('Availability slots created successfully');
    },
    onError: (error: ApiError) => {
      const errorMessage =
        error.response?.data?.error ||
        error.message ||
        'Failed to create availability slots';
      snackActions.error(errorMessage);
    },
  });
}

/**
 * Raw availability record as the API returns it
 */
export interface RawAvailability {
  id: number;
  start_time: string;
  end_time: string;
  status: 'available' | 'reserved';
  /** Kept for one of the tutor's students while they renew (status stays 'reserved') */
  held?: boolean;
  held_until?: string | null;
  /** The student's first name; only on the tutor's own calendar */
  held_for?: string | null;
  /** Held for a student on a pause of up to 14 days: the pause's last day */
  paused_until?: string | null;
  /** Inside that pause: the tutor may take this time back */
  releasable?: boolean;
}

/** A time the backend kept when asked to remove it, and why */
export interface KeptSlot {
  id: number;
  start_time: string;
  reason: string;
}

/**
 * Fetch a tutor's raw availability records for a date range
 */
export async function fetchTutorAvailabilities(
  tutorId: number,
  from: string,
  to: string,
): Promise<RawAvailability[]> {
  const res = await get(`/tutors/${tutorId}/availabilities`, {
    params: {
      'by_date_range[start_time]': from,
      'by_date_range[end_time]': to,
    },
  });
  const records = res.data.data || res.data || [];
  return Array.isArray(records) ? (records as RawAvailability[]) : [];
}

/**
 * Raw availability records for the availability editor (no calendar parsing)
 */
export function useTutorAvailabilities(
  tutorId: number | undefined,
  from: string,
  to: string,
) {
  return useQuery({
    queryKey: [
      ...queryKeys.calendar.userSlots({ userId: tutorId ?? 0, from, to }),
      'raw',
    ],
    queryFn: () => fetchTutorAvailabilities(tutorId as number, from, to),
    enabled: !!tutorId && !!from && !!to,
    staleTime: 30 * 1000,
  });
}

export interface SaveAvailabilityPayload {
  add: AvailabilitySlot[];
  removeIds: number[];
}

/**
 * Save the availability editor's pending changes in one go: new slots are
 * created first, then removed slots are deleted. One toast for the lot.
 */
export function useSaveAvailability() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      add,
      removeIds,
    }: SaveAvailabilityPayload): Promise<{ kept: KeptSlot[] }> => {
      if (add.length) await post(`/availabilities`, { availabilities: add });
      if (removeIds.length) {
        const response = await remove(`/availabilities`, {
          data: { ids: removeIds },
        });
        // Times kept (a lesson, a paused student's time after their return)
        return { kept: (response?.data?.data?.kept ?? []) as KeptSlot[] };
      }
      return { kept: [] };
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.calendar.all });
    },
  });
}

/**
 * Delete availability slots
 */
export function useDeleteSlots() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (ids: number[]) => {
      await remove(`/availabilities`, {
        data: { ids },
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: queryKeys.calendar.all,
      });
      snackActions.success('Availability slots deleted successfully');
    },
    onError: (error: ApiError) => {
      const errorMessage =
        error.response?.data?.error ||
        error.message ||
        'Failed to delete availability slots';
      snackActions.error(errorMessage);
    },
  });
}

/**
 * Has the tutor opened next week (Sunday to Saturday, Cairo time)? While
 * not, `reminder` says which reminder to show: "first" on Thursday and
 * Friday, "last" on Saturday, null on other days.
 */
export interface NextWeekStatus {
  starts_on: string;
  ends_on: string;
  opened: boolean;
  reminder: 'first' | 'last' | null;
}

export function useNextWeek(enabled: boolean) {
  return useQuery({
    queryKey: queryKeys.calendar.nextWeek(),
    queryFn: async (): Promise<NextWeekStatus> => {
      const res = await get(`/availabilities/next_week`);
      return res.data.data;
    },
    enabled,
    staleTime: 5 * 60 * 1000,
  });
}
