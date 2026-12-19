import type {
  TrialFeedback,
  TrialFeedbackInput,
  TrialFeedbackLevel,
} from '../../hooks/useTrialFeedback';

export const LEVELS: TrialFeedbackLevel[] = [
  'needs_support',
  'on_track',
  'ahead',
];
/** What the buy page offers (one weekly time per lesson, up to 3) */
export const LESSONS_PER_WEEK = [1, 2, 3];

/** The backend's limits */
export const SUMMARY_MAX = 2000;
export const FOCUS_MAX = 2000;
export const NOTE_MAX = 1000;

/** The page's address, which the backend's emails link to as well */
export const feedbackPath = (sessionId: number) =>
  `/trial-feedback/${sessionId}`;

/** The buy wizard opened on this child, course, board, tutor and lessons a
 * week (the link the emails use: the backend's buy_path, as it is) */
export const bookPlanPath = (
  feedback: Pick<
    TrialFeedback,
    | 'student_id'
    | 'grade_subject_id'
    | 'tutor_id'
    | 'exam_board_id'
    | 'buy_path'
  > &
    Partial<Pick<TrialFeedback, 'lessons_per_week'>>,
) => {
  if (feedback.buy_path) return feedback.buy_path;
  const params: Record<string, string> = {
    child: String(feedback.student_id),
    course: String(feedback.grade_subject_id),
    tutor: String(feedback.tutor_id),
  };
  if (feedback.exam_board_id) params.board = String(feedback.exam_board_id);
  if (
    feedback.lessons_per_week &&
    LESSONS_PER_WEEK.includes(feedback.lessons_per_week)
  )
    params.lessons = String(feedback.lessons_per_week);
  return `/buy?${new URLSearchParams(params).toString()}`;
};

export const firstName = (fullName?: string | null) =>
  (fullName ?? '').trim().split(/\s+/)[0] ?? '';

export interface FeedbackDraft {
  summary: string;
  level: TrialFeedbackLevel | '';
  focus: string;
  lessons_per_week: number | null;
  note_to_family: string;
}

export const emptyFeedbackDraft = (): FeedbackDraft => ({
  summary: '',
  level: '',
  focus: '',
  lessons_per_week: null,
  note_to_family: '',
});

export const draftFromFeedback = (feedback: TrialFeedback): FeedbackDraft => ({
  summary: feedback.summary ?? '',
  level: feedback.level ?? '',
  focus: feedback.focus ?? '',
  lessons_per_week: feedback.lessons_per_week ?? null,
  note_to_family: feedback.note_to_family ?? '',
});

export type FeedbackField =
  | 'summary'
  | 'level'
  | 'focus'
  | 'lessons_per_week'
  | 'note_to_family';

/** What is missing or too long, by field, as translation keys */
export const validateDraft = (
  draft: FeedbackDraft,
): Partial<Record<FeedbackField, string>> => {
  const errors: Partial<Record<FeedbackField, string>> = {};
  if (!draft.summary.trim()) errors.summary = 'REQUIRED';
  else if (draft.summary.length > SUMMARY_MAX) errors.summary = 'TOO_LONG';
  if (!draft.level) errors.level = 'PICK_LEVEL';
  if (!draft.focus.trim()) errors.focus = 'REQUIRED';
  else if (draft.focus.length > FOCUS_MAX) errors.focus = 'TOO_LONG';
  if (
    draft.lessons_per_week === null ||
    !LESSONS_PER_WEEK.includes(draft.lessons_per_week)
  )
    errors.lessons_per_week = 'PICK_LESSONS';
  if (draft.note_to_family.length > NOTE_MAX)
    errors.note_to_family = 'TOO_LONG';
  return errors;
};

/** The body the backend takes (only call once the draft is valid) */
export const inputFromDraft = (draft: FeedbackDraft): TrialFeedbackInput => ({
  summary: draft.summary.trim(),
  level: draft.level as TrialFeedbackLevel,
  focus: draft.focus.trim(),
  lessons_per_week: draft.lessons_per_week ?? 1,
  note_to_family: draft.note_to_family.trim() || null,
});

/** The last moment the tutor can change it: 2 days after writing */
export const editableUntil = (feedback: Pick<TrialFeedback, 'created_at'>) =>
  new Date(new Date(feedback.created_at).getTime() + 2 * 24 * 60 * 60 * 1000);

/** How long after a trial its tutor may write the feedback (the backend's
 * TrialFeedbacks::Due::WINDOW) */
export const FEEDBACK_WINDOW_DAYS = 14;

/** The trial ended longer ago than its feedback may be written */
export const feedbackWindowClosed = (
  endedAt?: string | null,
  now: number = Date.now(),
) =>
  !!endedAt &&
  new Date(endedAt).getTime() <
    now - FEEDBACK_WINDOW_DAYS * 24 * 60 * 60 * 1000;

/** A cancelled or missed trial: there is no feedback to write for it */
export const trialDidNotTakePlace = (status?: string | null) =>
  status === 'cancelled' || status === 'canceled' || status === 'missed';
