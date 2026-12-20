import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { AxiosRequestConfig } from 'axios';

import { get, putRequest } from '../assets/utils/api';
import { queryKeys } from '../lib/queryKeys';
import { ALL_CHILDREN } from '../lib/family-child';
import { useAppSelector } from '../redux/store';
import { selectCurrentUser } from '../redux/user/user.selectors';

/**
 * Feedback every few lessons (20 Dec 2026). After every 4 lessons held by
 * one child in one course with one tutor a round opens: the tutor sends the
 * family a progress report, and the family rates the lessons for Nafham.
 * The tutor never sees a family's rating, only their own average once three
 * families have rated.
 */

export type ReportProgress = 'improving' | 'steady' | 'needs_attention';

export interface ProgressReport {
  id: number;
  feedback_round_id: number;
  progress: ReportProgress;
  covered: string;
  strengths: string;
  focus: string;
  note_to_family: string | null;
  created_at: string;
  updated_at: string;
  /** The tutor may still correct it (2 days after sending) */
  editable: boolean;
}

export interface ReportDraft {
  progress?: ReportProgress | string;
  covered?: string;
  strengths?: string;
  focus?: string;
  note_to_family?: string | null;
  language?: string;
}

export interface FamilyReview {
  rating: number;
  tags: string[];
  comment: string | null;
  wants_call: boolean;
  created_at: string;
}

export interface RoundFacts {
  period_from: string;
  period_to: string;
  lessons_held: number;
  lesson_dates: string[];
  cancelled: number;
  missed: number;
  homework_set: number;
  homework_handed_in: number;
}

export interface FeedbackRound {
  id: number;
  number: number;
  student_id: number;
  /** The child's first name */
  student_name: string;
  tutor_id: number;
  tutor_name: string;
  grade_subject_id: number;
  course_name: string;
  opened_at: string;
  lessons_count: number;
  last_lesson_at: string;
  report: ProgressReport | null;
  /** late is only ever shown to the tutor */
  report_status: 'written' | 'due' | 'late' | 'closed';
  /** The AI's draft, for the tutor only */
  draft: ReportDraft | null;
  can_write: boolean;
  can_rate: boolean;
  review_closes_at: string | null;
  /** The family's own rating; never sent to the tutor */
  review: FamilyReview | null;
  /** Only on a single round */
  facts: RoundFacts | null;
}

export interface ReportInput {
  progress: ReportProgress;
  covered: string;
  strengths: string;
  focus: string;
  note_to_family: string | null;
}

export interface ReviewInput {
  rating: number;
  tags: string[];
  comment: string | null;
  wants_call: boolean;
}

export interface TutorRating {
  count: number;
  average: number;
}

/** A parent reads every child's rounds, whatever child is picked */
const useViewerConfig = (): AxiosRequestConfig => {
  const isParent = useAppSelector(selectCurrentUser)?.type === 'Parent';
  return isParent ? { headers: { 'X-Child-Id': ALL_CHILDREN } } : {};
};

/**
 * Rounds, newest first. due: the tutor's reports still to write; to_rate:
 * what the family can rate now; '' : everything the viewer can see.
 */
export function useFeedbackRounds(
  filter: '' | 'due' | 'to_rate' = '',
  enabled = true,
) {
  const config = useViewerConfig();
  return useQuery({
    queryKey: queryKeys.feedbackRounds.list(filter),
    queryFn: async () =>
      ((
        await get(`/feedback_rounds${filter ? `?filter=${filter}` : ''}`, {
          config,
        })
      ).data.data ?? []) as FeedbackRound[],
    enabled,
    staleTime: 60 * 1000,
  });
}

/** One round with its facts */
export function useFeedbackRound(id: number) {
  const config = useViewerConfig();
  return useQuery({
    queryKey: queryKeys.feedbackRounds.detail(id),
    queryFn: async () =>
      (await get(`/feedback_rounds/${id}`, { config })).data
        .data as FeedbackRound,
    enabled: id > 0,
    // A round that isn't the viewer's is a 404: no point asking again
    retry: (count, error) =>
      (error as { response?: { status?: number } })?.response?.status !== 404 &&
      count < 2,
  });
}

/** The tutor's average from families, null until three have rated */
export function useMyFamilyRating(enabled = true) {
  return useQuery({
    queryKey: queryKeys.feedbackRounds.myRating(),
    queryFn: async () => {
      const body = (await get('/feedback_rounds/my_rating')).data;
      return {
        rating: (body.data ?? null) as TutorRating | null,
        visibleAfter: (body.meta?.visible_after ?? 3) as number,
      };
    },
    enabled,
    staleTime: 5 * 60 * 1000,
  });
}

const useRoundMutation = <T>(id: number, path: string, key: string) => {
  const queryClient = useQueryClient();
  const config = useViewerConfig();
  return useMutation({
    mutationFn: async (input: T) =>
      (
        await putRequest(
          `/feedback_rounds/${id}/${path}`,
          { [key]: input },
          config,
        )
      ).data.data as FeedbackRound,
    onSuccess: (round) => {
      queryClient.setQueryData(queryKeys.feedbackRounds.detail(id), round);
      queryClient.invalidateQueries({ queryKey: queryKeys.feedbackRounds.all });
    },
  });
};

/** The tutor sends the report, or corrects it while they still may */
export const useSendReport = (id: number) =>
  useRoundMutation<ReportInput>(id, 'report', 'report');

/** The family rates the lessons */
export const useRateLessons = (id: number) =>
  useRoundMutation<ReviewInput>(id, 'review', 'review');
