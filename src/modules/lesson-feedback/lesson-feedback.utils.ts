import type {
  FeedbackRound,
  ReportDraft,
  ReportInput,
  ReportProgress,
  ReviewInput,
} from '../../hooks/useLessonFeedback';

export const PROGRESS: ReportProgress[] = [
  'improving',
  'steady',
  'needs_attention',
];

/** The quick tags a family can tick; the first five are praise */
export const TAGS = [
  'clear_explanations',
  'on_time',
  'engaging',
  'good_progress',
  'well_prepared',
  'hard_to_follow',
  'late_or_rushed',
  'connection_problems',
  'not_enough_practice',
] as const;
export const POSITIVE_TAGS: readonly string[] = TAGS.slice(0, 5);

/** The backend's limits */
export const TEXT_MAX = 2000;
export const NOTE_MAX = 1000;
export const COMMENT_MAX = 2000;
export const STARS = [1, 2, 3, 4, 5];

/** The page's address, which the emails and chat notices link to as well */
export const roundPath = (id: number, rate = false) =>
  `/progress-reports/${id}${rate ? '?rate=1' : ''}`;

/** ?rate=1: the family came to rate, so the rating card is brought into view */
export const wantsRating = (search: string) =>
  new URLSearchParams(search).get('rate') === '1';

export interface ReportForm {
  progress: ReportProgress | '';
  covered: string;
  strengths: string;
  focus: string;
  note_to_family: string;
}

export type ReportField = keyof ReportForm;

const isProgress = (value: unknown): value is ReportProgress =>
  PROGRESS.includes(value as ReportProgress);

/** What the tutor starts from: the sent report, else the AI's draft, else empty */
export const formFromRound = (
  round: Pick<FeedbackRound, 'report' | 'draft'>,
): ReportForm => {
  const source: ReportDraft | null = round.report ?? round.draft;
  return {
    progress: isProgress(source?.progress) ? source.progress : '',
    covered: source?.covered ?? '',
    strengths: source?.strengths ?? '',
    focus: source?.focus ?? '',
    note_to_family: source?.note_to_family ?? '',
  };
};

/** The form was filled in by the AI and not sent yet */
export const startsFromDraft = (
  round: Pick<FeedbackRound, 'report' | 'draft'>,
) => !round.report && !!round.draft && Object.keys(round.draft).length > 0;

/** What is missing or too long, by field, as translation keys */
export const validateReport = (
  form: ReportForm,
): Partial<Record<ReportField, string>> => {
  const errors: Partial<Record<ReportField, string>> = {};
  if (!form.progress) errors.progress = 'PICK_PROGRESS';
  (['covered', 'strengths', 'focus'] as const).forEach((field) => {
    if (!form[field].trim()) errors[field] = 'REQUIRED';
    else if (form[field].length > TEXT_MAX) errors[field] = 'TOO_LONG';
  });
  if (form.note_to_family.length > NOTE_MAX) errors.note_to_family = 'TOO_LONG';
  return errors;
};

/** The body the backend takes (only call once the form is valid) */
export const inputFromForm = (form: ReportForm): ReportInput => ({
  progress: form.progress as ReportProgress,
  covered: form.covered.trim(),
  strengths: form.strengths.trim(),
  focus: form.focus.trim(),
  note_to_family: form.note_to_family.trim() || null,
});

export interface RatingForm {
  rating: number;
  tags: string[];
  comment: string;
  wants_call: boolean;
}

export const emptyRating = (): RatingForm => ({
  rating: 0,
  tags: [],
  comment: '',
  wants_call: false,
});

export const toggleTag = (tags: string[], tag: string) =>
  tags.includes(tag) ? tags.filter((t) => t !== tag) : [...tags, tag];

/** A translation key for what is wrong, or null when it can be sent */
export const ratingError = (form: RatingForm): string | null => {
  if (!STARS.includes(form.rating)) return 'PICK_STARS';
  if (form.comment.length > COMMENT_MAX) return 'TOO_LONG';
  return null;
};

export const reviewFromForm = (form: RatingForm): ReviewInput => ({
  rating: form.rating,
  tags: form.tags.filter((tag) => (TAGS as readonly string[]).includes(tag)),
  comment: form.comment.trim() || null,
  wants_call: form.wants_call,
});

/** Low ratings invite a call: the form says so and ticks nothing for them */
export const suggestsCall = (rating: number) => rating > 0 && rating <= 2;

/** The last moment the tutor can correct it: 2 days after sending */
export const editableUntil = (createdAt: string) =>
  new Date(new Date(createdAt).getTime() + 2 * 24 * 60 * 60 * 1000);

export const firstName = (fullName?: string | null) =>
  (fullName ?? '').trim().split(/\s+/)[0] ?? '';
