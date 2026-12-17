import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { get, post } from '../assets/utils/api';
import { queryKeys } from '../lib/queryKeys';
import type { WeeklyEntry } from './useFreezes';

/**
 * The tutor has no room for the student any more (17 Dec 2026): a hold
 * gave the usual weekly times up (the 14-day renewal hold ran out, or a
 * long pause ended) and the tutor has filled them all since. The package
 * card shows the tutors for the course free then (Packages::NoRoom): the
 * family buys with one, or, with hours left, a parent asks Nafham to move
 * the hours to them (a tutor change request naming the tutor). Hooks stay
 * silent; components surface errors.
 */
export type NoRoomReason = 'renewal_hold' | 'pause';

/** A weekly opening as the buy wizard lists it: Cairo time, with its next start */
export interface NoRoomOpening extends WeeklyEntry {
  next_start?: string;
}

export interface NoRoomTutor {
  id: number;
  first_name: string;
  last_name: string;
  avatar?: string | null;
  recommended: boolean;
  ops_rating: number | null;
  /** Which of the student's usual times they are open at (UTC) */
  usual_times_free: WeeklyEntry[];
  /** Their openings near the usual times (Cairo time) */
  openings: NoRoomOpening[];
}

/** What the package list carries (no tutors: those come from GET /packages/:id/no_room) */
export interface NoRoomSummary {
  reason: NoRoomReason;
  since: string;
  tutor_name: string | null;
  /** UTC, like the package's usual_times */
  usual_times: WeeklyEntry[];
  /** Hours left: the family moves them rather than buying again */
  hours_left: boolean;
  /** The course to buy again: the package's own while it is still sold, else null */
  buy_course_id?: number | null;
  /** The exam board the student learnt it for: buying again starts on it */
  exam_board_id?: number | null;
  /** The family already asked to move the hours since (an open request) */
  move_asked?: { tutor_name: string | null; at: string } | null;
}

export interface NoRoom extends NoRoomSummary {
  tutors: NoRoomTutor[];
}

/** GET /packages/:id/no_room: the tutors free at the usual times, or null */
/** withTutors false: whether there is room only (fast; tutors come back empty) */
export function useNoRoom(
  packageId: number,
  enabled: boolean,
  withTutors = true,
) {
  return useQuery({
    queryKey: [
      ...queryKeys.packages.all,
      'no-room',
      packageId,
      withTutors,
    ] as const,
    queryFn: async () =>
      ((
        await get(
          `/packages/${packageId}/no_room${withTutors ? '' : '?tutors=0'}`,
        )
      ).data.data ?? null) as NoRoom | null,
    enabled,
    staleTime: 60 * 1000,
  });
}

/**
 * A parent asks Nafham to move the child's hours to the tutor they picked
 * (POST /family/children/:id/tutor_change_requests, reason "the tutor has no
 * time", the tutor named). Back office's Change tutor starts on them.
 */
export function useAskToMove() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: {
      childId: number;
      packageId: number;
      tutorId: number;
      wishedTimes: string;
    }) =>
      (
        await post(`/family/children/${input.childId}/tutor_change_requests`, {
          package_id: input.packageId,
          reason: 'tutor_no_time',
          wished_tutor_id: input.tutorId,
          wished_times: input.wishedTimes,
        })
      ).data.data as { id: number; wished_tutor_name: string | null },
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: queryKeys.packages.all }),
  });
}

/** The wizard opened on the tutor for this course: `/buy?child=&course=&tutor=&board=` */
export const buyWithPath = (input: {
  studentId: number;
  courseId: number;
  /** Left out (no-room, 17 Dec 2026): the family picks weekly times first, then a tutor free then */
  tutorId?: number;
  examBoardId?: number | null;
}): string => {
  const params = new URLSearchParams({
    child: String(input.studentId),
    course: String(input.courseId),
  });
  if (input.tutorId) params.set('tutor', String(input.tutorId));
  if (input.examBoardId) params.set('board', String(input.examBoardId));
  return `/buy?${params.toString()}`;
};
