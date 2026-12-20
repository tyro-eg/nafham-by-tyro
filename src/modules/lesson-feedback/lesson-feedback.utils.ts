import type {
  FeedbackRound,
  ProgressReport,
  ReportInput,
  ReportProgress,
  ReviewInput,
} from '../../hooks/useLessonFeedback';
import type { CurrentUser } from '../../assets/types';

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

/**
 * Whoever pays rates the lessons: a parent, or a student on their own. A
 * student with their own login inside a family only reads the report.
 */
export const paysForLessons = (
  user?: Pick<CurrentUser, 'type' | 'family_id'> | null,
) => user?.type === 'Parent' || (user?.type === 'Student' && !user.family_id);

/**
 * A name inside a translated sentence, kept apart from the text around it
 * (Unicode first-strong isolate), so "Omar · IGCSE Chemistry مع Sara" reads
 * in the page's direction whichever script the names are in.
 */
export const isolate = (text: string) => `\u2068${text}\u2069`;

export interface ReportForm {
  progress: ReportProgress | '';
  covered: string;
  strengths: string;
  focus: string;
  note_to_family: string;
}

export type ReportField = keyof ReportForm;
export type ReportText = Exclude<ReportField, 'progress'>;

const REQUIRED_TEXTS = ['covered', 'strengths', 'focus'] as const;

const isProgress = (value: unknown): value is ReportProgress =>
  PROGRESS.includes(value as ReportProgress);

/** The AI's output is stored as it came: anything but text counts as empty */
const textOf = (value: unknown) => (typeof value === 'string' ? value : '');

/** What the tutor starts from: the sent report, else the AI's draft, else empty */
export const formFromRound = (
  round: Pick<FeedbackRound, 'report' | 'draft'>,
): ReportForm => {
  const source = (round.report ?? round.draft ?? {}) as Record<string, unknown>;
  return {
    progress: isProgress(source.progress) ? source.progress : '',
    covered: textOf(source.covered),
    strengths: textOf(source.strengths),
    focus: textOf(source.focus),
    note_to_family: textOf(source.note_to_family),
  };
};

/** The form was filled in by the AI and not sent yet (a draft with only its
 * language, or only blanks, filled in nothing) */
export const startsFromDraft = (
  round: Pick<FeedbackRound, 'report' | 'draft'>,
) => {
  if (round.report || !round.draft) return false;
  const form = formFromRound(round);
  return (
    !!form.progress ||
    (['covered', 'strengths', 'focus', 'note_to_family'] as const).some(
      (field) => form[field].trim() !== '',
    )
  );
};

/** What is missing or too long, by field, as translation keys. The text is
 * measured as it is sent: trimmed */
export const validateReport = (
  form: ReportForm,
): Partial<Record<ReportField, string>> => {
  const errors: Partial<Record<ReportField, string>> = {};
  if (!form.progress) errors.progress = 'PICK_PROGRESS';
  REQUIRED_TEXTS.forEach((field) => {
    const text = form[field].trim();
    if (!text) errors[field] = 'REQUIRED';
    else if (text.length > TEXT_MAX) errors[field] = 'TOO_LONG';
  });
  if (form.note_to_family.trim().length > NOTE_MAX)
    errors.note_to_family = 'TOO_LONG';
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

/**
 * What the tutor just did: sent it (the family is emailed) or changed one
 * already sent (no email). Sent from another tab meanwhile counts as a
 * change: the server keeps created_at and moves updated_at on a correction.
 */
export const savedKind = (
  before: ProgressReport | null,
  after: ProgressReport | null,
): 'sent' | 'changed' =>
  before || (after && after.updated_at !== after.created_at)
    ? 'changed'
    : 'sent';

/**
 * Runs `send` unless the last one is still on its way, so a double-clicked
 * Send (or Enter pressed twice) is one PUT. `busy` is a ref the form keeps.
 */
export const sendOnce = async (
  busy: { current: boolean },
  send: () => Promise<void>,
) => {
  if (busy.current) return;
  busy.current = true;
  try {
    await send();
  } finally {
    busy.current = false;
  }
};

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
  if (form.comment.trim().length > COMMENT_MAX) return 'TOO_LONG';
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

/**
 * The payer's rating card: the form while they can rate, their rating once
 * given, "closed" when the time ran out (only when they came to rate, or
 * had the form open), else nothing (never asked).
 */
export const ratingCard = (
  round: Pick<FeedbackRound, 'can_rate' | 'review' | 'review_closes_at'>,
  cameToRate: boolean,
): 'form' | 'rated' | 'closed' | null => {
  if (round.review) return 'rated';
  if (round.can_rate) return 'form';
  return cameToRate && round.review_closes_at ? 'closed' : null;
};

/** No report and none coming: the tutor's two weeks passed */
export const reportMissed = (
  round: Pick<FeedbackRound, 'report' | 'report_status'>,
) => !round.report && round.report_status === 'closed';

/** How many of the latest reports the home pages show */
export const HOME_LATEST = 3;

/**
 * The family's home: rounds to rate first, then the latest, leaving out the
 * ones with nothing to read or do (no report coming, no rating to give).
 */
export const homeRounds = (rounds: FeedbackRound[]) =>
  rounds
    .filter((round) => round.can_rate || !reportMissed(round))
    .sort((a, b) => Number(b.can_rate) - Number(a.can_rate))
    .slice(0, HOME_LATEST);
