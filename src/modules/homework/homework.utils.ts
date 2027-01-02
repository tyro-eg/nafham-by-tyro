import { differenceInCalendarDays, formatDistanceToNowStrict } from 'date-fns';
import { arSA } from 'date-fns/locale/ar-SA';
import { enUS } from 'date-fns/locale/en-US';

import {
  isOverdue,
  type Assignment,
  type AssignmentStatus,
  type AssignmentCounts,
  type AssignmentSummary,
  type Rubric,
  type RubricPayload,
  type MarkPoint,
  type MarksTrend,
} from '../../hooks/useAssignments';
import type { NewRubricFormData } from '../../schemas/assignmentSchemas';
import type { AssignmentFilters } from '../../lib/queryKeys';
import { zoned } from '../../lib/clock';
import { formatInstant } from '../../lib/format-instant';

const DATE_FNS_LOCALES = { ar: arSA, en: enUS } as const;

/** The date-fns locale for the active language (Latin digits either way) */
export const dateFnsLocale = (language: string) =>
  DATE_FNS_LOCALES[language as keyof typeof DATE_FNS_LOCALES] ?? enUS;

export { fullName } from '../../lib/people';

/**
 * The courses to filter by, read off the viewer's packages: every course,
 * or one student's when a student (or child) is picked. By name.
 */
export const courseOptions = (
  packages: {
    student: { id: number };
    grade_subject: { id: number; full_course_name: string };
  }[],
  studentId?: string,
) => {
  const byId = new Map<number, string>();
  packages
    .filter((pkg) => !studentId || String(pkg.student.id) === studentId)
    .forEach((pkg) =>
      byId.set(pkg.grade_subject.id, pkg.grade_subject.full_course_name),
    );
  return Array.from(byId, ([id, name]) => ({ id, name })).sort((a, b) =>
    a.name.localeCompare(b.name),
  );
};

/**
 * The student (or child) the list is narrowed to. A parent's requests are
 * about the child picked in the header (X-Child-Id), so the child filter
 * only applies on "All children": with one child picked, a stale pick of
 * another child (from the family page's link or before switching) would
 * leave the list empty.
 */
export const studentFilter = (
  picked: string,
  { isParent, allChildren }: { isParent: boolean; allChildren: boolean },
): string => (isParent && !allChildren ? 'all' : picked);

/** Absolute date + time, e.g. "Mon, 3 Nov, 6:00 PM", Latin digits in Arabic */
export const formatDateTime = (iso: string, language: string) =>
  formatInstant(iso, `${language}-u-nu-latn`);

/**
 * Relative distance to now in calendar days, as the "Due in X days" chip
 * counts them: "tomorrow", "in 6 days", "2 days ago". On the day itself it
 * says the hours ("in 3 hours", "2 hours ago").
 */
export const formatRelative = (
  iso: string,
  language: string,
  now = new Date(),
) => {
  const due = new Date(iso);
  const days = differenceInCalendarDays(zoned(due), zoned(now));
  if (days !== 0) {
    return new Intl.RelativeTimeFormat(`${language}-u-nu-latn`, {
      numeric: 'auto',
    }).format(days, 'day');
  }
  return formatDistanceToNowStrict(due, {
    addSuffix: true,
    roundingMethod: 'floor',
    locale: dateFnsLocale(language),
  });
};

/** An answer takes up to 10 files of up to 25 MB each (as the server) */
export const MAX_ANSWER_FILES = 10;
export const MAX_ANSWER_FILE_BYTES = 25 * 1024 * 1024;

/**
 * The files that can join an answer, and why any were left out: too big,
 * empty, or past the 10-file limit. Checked before upload so the student
 * is told at once, not after a failed submit.
 */
export const checkAnswerFiles = (current: File[], added: File[]) => {
  const kept: File[] = [];
  const tooBig: string[] = [];
  const empty: string[] = [];
  let overLimit = 0;
  added.forEach((file) => {
    if (file.size === 0) empty.push(file.name);
    else if (file.size > MAX_ANSWER_FILE_BYTES) tooBig.push(file.name);
    else if (current.length + kept.length >= MAX_ANSWER_FILES) overLimit += 1;
    else kept.push(file);
  });
  return { kept, tooBig, empty, overLimit };
};

/** Where an unsent answer is kept on this device: one per person and homework */
export const answerDraftKey = (slug: string, userId: number | string) =>
  `hw-answer-draft:${userId}:${slug}`;

export const readAnswerDraft = (key: string) => {
  try {
    return window.localStorage.getItem(key) ?? '';
  } catch {
    return '';
  }
};

export const saveAnswerDraft = (key: string, body: string) => {
  try {
    if (body.trim()) window.localStorage.setItem(key, body);
    else window.localStorage.removeItem(key);
  } catch {
    // Private mode or full storage: the draft just is not kept
  }
};

/**
 * What to keep as the unsent draft: nothing when the text is what was
 * handed in. The answer is sent trimmed, so spaces or a line break at the
 * ends do not make a draft (or a "draft restored" note next time).
 */
export const draftToKeep = (body: string, handedIn: string | null = '') =>
  body.trim() === (handedIn ?? '').trim() ? '' : body;

export const formatFileSize = (bytes: number) => {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

/** Handed in, then sent back by the tutor and open again */
export const isSentBack = (assignment: Assignment) =>
  assignment.status === 'assigned' && Boolean(assignment.changes_requested_at);

/**
 * The tutor marks handed-in work (and edits a released review). Sent back,
 * it is with the student until they hand it in again: saving a review then
 * would mark it handed in behind the student's back.
 */
export const canMarkNow = (assignment: Assignment) =>
  assignment.status === 'submitted' || assignment.status === 'reviewed';

export type StatusTone = 'sky' | 'mint' | 'sun' | 'lilac' | 'coral';

export interface StatusChip {
  /** Translation key under HOMEWORK.STATUS */
  key: string;
  /** Interpolation values for the key, if any */
  values?: Record<string, number>;
  tone: StatusTone;
}

/**
 * What the status chip says for the given viewer. Students get the
 * friendlier "Due in X days" / "Feedback ready" wording.
 */
export const statusChip = (
  assignment: Assignment,
  viewer: 'tutor' | 'student',
  now = new Date(),
): StatusChip => {
  if (assignment.status === 'reviewed') {
    return viewer === 'student'
      ? { key: 'FEEDBACK_READY', tone: 'lilac' }
      : { key: 'REVIEWED', tone: 'lilac' };
  }
  if (assignment.status === 'submitted') {
    return viewer === 'student'
      ? { key: 'SUBMITTED', tone: 'mint' }
      : { key: 'TO_REVIEW', tone: 'mint' };
  }
  if (isSentBack(assignment)) return { key: 'SENT_BACK', tone: 'sun' };
  if (assignment.closed) return { key: 'CLOSED', tone: 'coral' };
  if (isOverdue(assignment, now)) return { key: 'OVERDUE', tone: 'coral' };

  const days = differenceInCalendarDays(new Date(assignment.due_at), now);
  if (days <= 0) return { key: 'DUE_TODAY', tone: 'sun' };
  return { key: 'DUE_IN_DAYS', values: { count: days }, tone: 'sky' };
};

/**
 * The courses every picked student takes with this tutor, in the first
 * student's order: one homework for several students needs one course.
 */
export const sharedCourses = <T extends { id: number }>(lists: T[][]): T[] => {
  if (lists.length === 0) return [];
  const [first, ...rest] = lists;
  return first.filter((course) =>
    rest.every((list) => list.some((other) => other.id === course.id)),
  );
};

/**
 * The tutor's past homework to start a new one from: newest first, and
 * the same title in the same course only once (set for several students,
 * it is one homework to them)
 */
export const pastHomeworkOptions = (assignments: Assignment[]) => {
  const seen = new Set<string>();
  return [...assignments]
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
    .filter((assignment) => {
      const key = `${assignment.grade_subject.id}:${assignment.title
        .trim()
        .toLowerCase()}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
};

/** What a new homework copies from a past one ("Use again") */
export interface HomeworkPrefill {
  title: string;
  instructions: string;
  grade_subject_id: string;
  rubric_id: string;
  accept_late: boolean;
  /** The source's slug, so its files come along */
  copy_of: string;
}

/**
 * The fields to carry over: title, instructions, course, rubric and
 * whether late answers are taken. Students and the due date start fresh.
 */
export const reuseFrom = (assignment: Assignment): HomeworkPrefill => ({
  title: assignment.title,
  instructions: assignment.instructions ?? '',
  grade_subject_id: String(assignment.grade_subject.id),
  rubric_id: assignment.rubric ? String(assignment.rubric.id) : '',
  accept_late: assignment.accept_late ?? true,
  copy_of: assignment.slug,
});

/**
 * "Start from a template": the new-rubric form filled with a template's
 * title and criteria, for the tutor to change and save as their own.
 */
export const rubricFormFrom = (
  rubric: Pick<Rubric, 'title' | 'criteria'>,
): NewRubricFormData => ({
  title: rubric.title,
  criteria: rubric.criteria.map((criterion) => ({
    name: criterion.name,
    description: criterion.description ?? '',
    max_points: String(criterion.max_points),
  })),
});

/** The new-rubric form as the server takes it: trimmed, points as numbers */
export const newRubricPayload = (form: NewRubricFormData): RubricPayload => ({
  title: form.title.trim(),
  criteria: form.criteria.map((criterion) => ({
    name: criterion.name.trim(),
    description: criterion.description?.trim() || undefined,
    max_points: Number(criterion.max_points),
  })),
});

/**
 * The rubric to send with the homework when the tutor made one in the
 * form: the one made on an earlier try if the form still says the same
 * (so a failed send then a retry does not make it twice), else null to
 * make it now.
 */
export const reusableRubricId = (
  payload: RubricPayload,
  made: { payload: RubricPayload; id: number } | null,
): number | null =>
  made && JSON.stringify(made.payload) === JSON.stringify(payload)
    ? made.id
    : null;

export type SummaryKey = keyof AssignmentCounts;

export interface SummaryItem {
  /** Also the list filter (`filter=<key>`) that lists exactly these */
  key: SummaryKey;
  count: number;
}

// What each side cares about first
const SUMMARY_ORDER: Record<'tutor' | 'student', SummaryKey[]> = {
  tutor: ['handed_in', 'late', 'sent_back', 'to_do', 'reviewed'],
  student: ['to_do', 'late', 'sent_back', 'reviewed', 'handed_in'],
};

/**
 * The counts for the strip above the list, in the viewer's order, leaving
 * out the ones at zero
 */
export const summaryItems = (
  summary: AssignmentSummary | undefined,
  viewer: 'tutor' | 'student',
): SummaryItem[] =>
  summary
    ? SUMMARY_ORDER[viewer]
        .map((key) => ({ key, count: summary[key] ?? 0 }))
        .filter((item) => item.count > 0)
    : [];

export const ALL = 'all';
export type StatusFilter = AssignmentStatus | typeof ALL;

/**
 * What the list shows: one summary tile's homework (exactly what the tile
 * counts) or one status, never both at once
 */
export interface ListPick {
  status: StatusFilter;
  tile: SummaryKey | null;
}

export const NO_PICK: ListPick = { status: ALL, tile: null };

/** A tile lists its own homework; tapping the pressed tile again lists all */
export const pickTile = (pick: ListPick, tile: SummaryKey): ListPick =>
  pick.tile === tile ? NO_PICK : { status: ALL, tile };

/**
 * The pick the list uses: a tile that is not shown (its count is 0, as for
 * another child picked in the header) falls back to all, so the list never
 * stays filtered by a tile nobody can see or unpress
 */
export const shownPick = (
  pick: ListPick,
  shown: SummaryItem[],
  loaded: boolean,
): ListPick =>
  pick.tile && loaded && !shown.some((item) => item.key === pick.tile)
    ? NO_PICK
    : pick;

/** A status (or "All") clears the tile */
export const pickStatus = (status: StatusFilter): ListPick => ({
  status,
  tile: null,
});

/**
 * The list's query params: the tile as `filter` (or the status), the
 * student or child, the course and the words; "all" and blanks left out
 */
export const listFilters = ({
  pick,
  studentId,
  courseId,
  query,
}: {
  pick: ListPick;
  studentId: string;
  courseId: string;
  query: string;
}): AssignmentFilters => ({
  ...(pick.tile
    ? { filter: pick.tile }
    : pick.status !== ALL
      ? { status: pick.status }
      : {}),
  ...(studentId !== ALL ? { student_id: Number(studentId) } : {}),
  ...(courseId !== ALL ? { grade_subject_id: Number(courseId) } : {}),
  ...(query ? { q: query } : {}),
});

/** Longest reply under the feedback the server takes */
export const MAX_FEEDBACK_REPLY = 2000;

/** A reply that can be sent: not blank, not over the limit */
export const replyProblem = (body: string): 'EMPTY' | 'TOO_LONG' | null => {
  const text = body.trim();
  if (!text) return 'EMPTY';
  if (text.length > MAX_FEEDBACK_REPLY) return 'TOO_LONG';
  return null;
};

/** Feedback the student (or a parent) can read, mark read and reply to */
export const feedbackReleased = (assignment: Assignment) =>
  assignment.status === 'reviewed' && assignment.review?.status === 'released';

/**
 * The tutor's hint on a reviewed homework: REPLIED when the student or a
 * parent wrote last under the feedback (waiting on the tutor), READ when
 * they said "Got it" (or the tutor answered last), else nothing
 */
export const feedbackHint = (
  assignment: Assignment,
): 'REPLIED' | 'READ' | null => {
  const review = assignment.review;
  if (!review || !feedbackReleased(assignment)) return null;
  const last = review.replies?.[review.replies.length - 1];
  if (last && last.author.role !== 'tutor') return 'REPLIED';
  return review.feedback_read_at ? 'READ' : null;
};

/** One row of marks over time: the viewer's own, or one child's */
export interface MarksStrip {
  key: string;
  /** The child's first name, for a parent */
  name?: string;
  marks: MarkPoint[];
  trend: MarksTrend;
}

/**
 * The marks-over-time rows for the homework page: the student's own (or the
 * one child the parent picked in the header), else each child's, or only
 * the child picked in the filter. Rows without any mark are left out.
 */
export const marksStrips = (
  summary: AssignmentSummary | undefined,
  studentId?: string,
): MarksStrip[] => {
  if (!summary) return [];
  const strips: MarksStrip[] = summary.children
    ? summary.children
        .filter((child) => !studentId || String(child.id) === studentId)
        .map((child) => ({
          key: `child-${child.id}`,
          name: child.first_name,
          marks: child.marks,
          trend: child.trend,
        }))
    : [
        {
          key: 'own',
          marks: summary.marks ?? [],
          trend: summary.trend ?? 'not_enough',
        },
      ];
  return strips.filter((strip) => strip.marks.length > 0);
};

const TREND_KEYS: Record<MarksTrend, string> = {
  up: 'UP',
  down: 'DOWN',
  steady: 'STEADY',
  not_enough: 'NOT_ENOUGH',
};

/** The HOMEWORK.MARKS.* key for a direction (unknown ones read as too few) */
export const trendKey = (trend: MarksTrend | undefined) =>
  (trend && TREND_KEYS[trend]) ?? TREND_KEYS.not_enough;

export interface MarkBar {
  x: number;
  y: number;
  width: number;
  height: number;
  percent: number;
}

/**
 * Bars for the little marks chart, oldest on the left: each as tall as its
 * percent of the chart's height (at least 2 so a zero still shows)
 */
export const markBars = (
  percents: number[],
  { width, height, gap = 3 }: { width: number; height: number; gap?: number },
): MarkBar[] => {
  if (percents.length === 0) return [];
  const barWidth = (width - gap * (percents.length - 1)) / percents.length;
  return percents.map((percent, i) => {
    const clamped = Math.min(100, Math.max(0, percent));
    const barHeight = Math.max(2, (clamped / 100) * height);
    return {
      x: i * (barWidth + gap),
      y: height - barHeight,
      width: barWidth,
      height: barHeight,
      percent,
    };
  });
};
