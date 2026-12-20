import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { AxiosRequestConfig } from 'axios';

import { get, putRequest } from '../assets/utils/api';
import { queryKeys } from '../lib/queryKeys';
import { ALL_CHILDREN } from '../lib/family-child';
import { useAppSelector } from '../redux/store';
import { selectCurrentUser } from '../redux/user/user.selectors';

/**
 * After a free trial the tutor writes feedback for the family: how it
 * went, the student's level, what to work on and how many lessons a week
 * they recommend. The family reads it and can book that plan.
 */

export type TrialFeedbackLevel = 'needs_support' | 'on_track' | 'ahead';

export interface TrialFeedback {
  id: number;
  session_id: number;
  summary: string;
  level: TrialFeedbackLevel;
  focus: string;
  /** 1 to 3, what the buy page offers */
  lessons_per_week: number;
  note_to_family: string | null;
  created_at: string;
  updated_at: string;
  /** The tutor may still change it (2 days after writing) */
  editable: boolean;
  tutor_id: number;
  tutor_name: string;
  student_id: number;
  /** The student's first name */
  student_name: string;
  course_name: string;
  grade_subject_id: number;
  trial_at: string;
  exam_board_id?: number | null;
  /** The buy wizard with child, course, board, tutor and lessons a week picked */
  buy_path?: string;
}

/** A free trial the tutor still owes feedback on */
export interface TrialFeedbackDue {
  session_id: number;
  student_id: number;
  student_name: string;
  course_name: string;
  trial_at: string;
  overdue: boolean;
}

export interface TrialFeedbackInput {
  summary: string;
  level: TrialFeedbackLevel;
  focus: string;
  lessons_per_week: number;
  note_to_family: string | null;
}

export interface SessionTrialFeedback {
  feedback: TrialFeedback | null;
  /** The viewer is the trial's tutor and may write or change it now */
  canWrite: boolean;
  trial: TrialFeedbackDue;
}

/** A parent reads every child's trials (and progress reports), whatever
 * child is picked */
export const useViewerConfig = (): AxiosRequestConfig => {
  const isParent = useAppSelector(selectCurrentUser)?.type === 'Parent';
  return isParent ? { headers: { 'X-Child-Id': ALL_CHILDREN } } : {};
};

/** The tutor's held trials still without feedback (others get none) */
export function useTrialFeedbackDue(enabled = true) {
  return useQuery({
    queryKey: queryKeys.trialFeedbacks.due(),
    queryFn: async () =>
      ((await get('/trial_feedbacks/due')).data.data ??
        []) as TrialFeedbackDue[],
    enabled,
    staleTime: 60 * 1000,
  });
}

/** Written feedback, newest first: a tutor's own, or the family's children's */
export function useTrialFeedbacks(enabled = true) {
  const config = useViewerConfig();
  return useQuery({
    queryKey: queryKeys.trialFeedbacks.list(),
    queryFn: async () =>
      ((await get('/trial_feedbacks', { config })).data.data ??
        []) as TrialFeedback[],
    enabled,
    staleTime: 60 * 1000,
  });
}

/** One trial's feedback (or null), and whether the viewer may write it */
export function useSessionTrialFeedback(sessionId: number) {
  const config = useViewerConfig();
  return useQuery({
    queryKey: queryKeys.trialFeedbacks.detail(sessionId),
    queryFn: async (): Promise<SessionTrialFeedback> => {
      const body = (
        await get(`/sessions/${sessionId}/trial_feedback`, { config })
      ).data;
      return {
        feedback: (body.data ?? null) as TrialFeedback | null,
        canWrite: !!body.meta?.can_write,
        trial: body.meta?.trial as TrialFeedbackDue,
      };
    },
    enabled: sessionId > 0,
    // A trial that isn't the viewer's is a 404: no point asking again
    retry: (count, error) =>
      (error as { response?: { status?: number } })?.response?.status !== 404 &&
      count < 2,
  });
}

/** The tutor writes or changes the feedback */
export function useSaveTrialFeedback(sessionId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: TrialFeedbackInput) =>
      (
        await putRequest(`/sessions/${sessionId}/trial_feedback`, {
          trial_feedback: input,
        })
      ).data.data as TrialFeedback,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.trialFeedbacks.all });
      // The session's trial_feedback_status changes from due to written
      queryClient.invalidateQueries({ queryKey: queryKeys.sessions.all });
    },
  });
}
