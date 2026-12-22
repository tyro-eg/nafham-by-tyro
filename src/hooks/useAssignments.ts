import { useMemo } from 'react';
import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
} from '@tanstack/react-query';
import { get, patch, post, putRequest, remove } from '../assets/utils/api';
import { queryKeys, type AssignmentFilters } from '../lib/queryKeys';
import type {
  FileNoteRecord,
  PageMarks,
} from '../modules/homework/file-notes/file-notes.utils';

/**
 * Homework: a tutor assigns work to one of their students, the student
 * submits an answer (text and/or files) and the tutor reviews it against
 * an optional rubric. Hooks stay silent; components surface errors.
 */
export type AssignmentStatus = 'assigned' | 'submitted' | 'reviewed';
export type ReviewStatus = 'draft' | 'released';

export interface AttachmentFile {
  id: number;
  filename: string;
  url: string;
  content_type: string;
  byte_size: number;
  /** Answer files only: the tutor has written notes on it */
  has_notes?: boolean;
  /** Answer files only: an image or a PDF, so it takes notes */
  can_note?: boolean;
  /** Answer files that take notes: the file served through the API (for PDFs) */
  source_url?: string | null;
}

export interface RubricCriterion {
  name: string;
  description: string | null;
  max_points: number;
}

export interface Rubric {
  id: number;
  title: string;
  criteria: RubricCriterion[];
  shared: boolean;
  /** A ready rubric to start from: copied into the tutor's own, never used as is */
  template?: boolean;
  created_at: string;
}

/** The rubric as embedded in an assignment (no `shared` flag) */
export interface AssignmentRubric {
  id: number;
  title: string;
  criteria: RubricCriterion[];
}

export interface AssignmentTutor {
  id: number;
  first_name: string;
  last_name: string;
  email: string;
  phone_number: string;
  active: boolean;
  type: 'Tutor';
}

export interface AssignmentStudent {
  id: number;
  first_name: string;
  last_name: string;
  email: string;
  phone_number: string;
  country_code: string;
  nationality: string;
  active: boolean;
  type: 'Student';
}

export interface AssignmentSubmission {
  id: number;
  body: string | null;
  submitted_at: string;
  /** When it was first handed in; a redo keeps this */
  first_submitted_at?: string | null;
  files: AttachmentFile[];
}

export interface CriterionMark {
  name: string;
  max_points: number;
  points: number;
}

/** Who wrote a message under the feedback, or said "Got it" */
export type FeedbackPersonRole = 'student' | 'parent' | 'tutor';

export interface FeedbackPerson {
  id: number;
  name: string;
  role: FeedbackPersonRole;
}

/** One message in the thread under released feedback */
export interface FeedbackReply {
  id: number;
  body: string;
  created_at: string;
  author: FeedbackPerson;
}

export interface AssignmentReview {
  id: number;
  criterion_marks: CriterionMark[];
  total_points: number;
  max_points: number;
  feedback: string | null;
  status: ReviewStatus;
  released_at: string | null;
  /** When the student (or a parent) said "Got it"; the first one counts */
  feedback_read_at?: string | null;
  feedback_read_by?: FeedbackPerson | null;
  /** The thread under the feedback, oldest first */
  replies?: FeedbackReply[];
}

export interface Assignment {
  id: number;
  slug: string;
  title: string;
  instructions: string | null;
  due_at: string;
  status: AssignmentStatus;
  opened_at: string | null;
  created_at: string;
  /** Whether answers are taken after the due date */
  accept_late?: boolean;
  /** The session it was set from, if any */
  session_id?: number | null;
  /** When the tutor last sent it back for changes, and what to change */
  changes_requested_at?: string | null;
  changes_note?: string | null;
  /** How many times it was sent back */
  redo_count?: number;
  /** First handed in after the due date */
  late?: boolean;
  /** Past due, nothing handed in, and no late answers taken */
  closed?: boolean;
  updated_at: string;
  tutor: AssignmentTutor;
  student: AssignmentStudent;
  grade_subject: { id: number; full_course_name: string };
  rubric: AssignmentRubric | null;
  attachments: AttachmentFile[];
  /** Shared materials picked to go with it (its own files are in attachments) */
  materials?: {
    id: number;
    title: string;
    source: string;
    file: AttachmentFile | null;
  }[];
  submission: AssignmentSubmission | null;
  /** A student only ever receives a released review; a tutor also sees drafts */
  review: AssignmentReview | null;
}

/** Fields of a new or edited assignment (sent as multipart FormData) */
export interface AssignmentPayload {
  title: string;
  instructions?: string;
  /** ISO 8601 */
  due_at: string;
  student_id: number;
  grade_subject_id: number;
  rubric_id?: number | null;
  attachments?: File[];
  /** Shared materials that go with it; leave out to keep the earlier picks */
  material_ids?: number[];
  /** Take answers after the due date (the server defaults to yes) */
  accept_late?: boolean;
  /** The session it is set from */
  session_id?: number | null;
  /** "Use again": the slug of the tutor's homework it starts from; its files
   * come along when no new ones are attached */
  copy_of?: string | null;
  /** Set from the tutor's bank: its files come along when no new ones are
   * attached */
  bank_item_id?: number | null;
}

/** The same homework for several students at once (all or none) */
export type BulkAssignmentPayload = Omit<
  AssignmentPayload,
  'student_id' | 'material_ids' | 'session_id'
> & { student_ids: number[] };

/** How many of the viewer's homework are in each state */
export interface AssignmentCounts {
  to_do: number;
  late: number;
  handed_in: number;
  reviewed: number;
  sent_back: number;
}

/** Which way the latest marks go; "not_enough" with fewer than three */
export type MarksTrend = 'up' | 'down' | 'steady' | 'not_enough';

/** One marked homework: the released review's percent */
export interface MarkPoint {
  slug: string;
  title: string;
  course: string | null;
  percent: number;
  released_at: string;
}

/** The latest marks (up to eight), oldest first, and their direction */
export interface MarksOverTime {
  marks: MarkPoint[];
  trend: MarksTrend;
}

export interface ChildMarks extends MarksOverTime {
  id: number;
  first_name: string;
  last_name: string;
}

/**
 * The counts, plus marks over time: a student's own (or one child's when
 * the parent picked one), or each child's for a parent on all children.
 * Tutors (and older servers) get neither.
 */
export interface AssignmentSummary
  extends AssignmentCounts,
    Partial<MarksOverTime> {
  children?: ChildMarks[];
}

export interface SubmissionPayload {
  body?: string;
  files?: File[];
}

export interface ReviewPayload {
  criterion_marks: CriterionMark[];
  feedback?: string;
  /** false saves a draft the student cannot see; true marks it reviewed */
  release: boolean;
}

export interface RubricPayload {
  title: string;
  criteria: { name: string; description?: string; max_points: number }[];
}

interface AssignmentsPage {
  data: Assignment[];
  /** How many there are in all, across every page */
  total: number;
  page: number;
  totalPages: number;
}

interface RubricsResponse {
  data: Rubric[];
}

// One page of the list; "Show more" loads the next
export const ASSIGNMENTS_PAGE_SIZE = 30;
// The past homework the assign form offers to start from (as before paging)
export const PAST_HOMEWORK_PICKER_SIZE = 100;

/** Every list and detail of homework is stale once any of it changes, and
 * so are the family page's homework counts */
const refreshAssignments = (queryClient: QueryClient) => () => {
  queryClient.invalidateQueries({ queryKey: queryKeys.assignments.all });
  queryClient.invalidateQueries({ queryKey: ['family', 'overview'] });
};

/** Rails nested keys: assignment[title], assignment[attachments][] ... */
const assignmentFormData = (
  payload: Omit<AssignmentPayload, 'student_id'> & { student_id?: number },
): FormData => {
  const form = new FormData();
  form.append('assignment[title]', payload.title);
  form.append('assignment[instructions]', payload.instructions ?? '');
  form.append('assignment[due_at]', payload.due_at);
  if (payload.student_id) {
    form.append('assignment[student_id]', String(payload.student_id));
  }
  form.append('assignment[grade_subject_id]', String(payload.grade_subject_id));
  if (payload.accept_late !== undefined) {
    form.append('assignment[accept_late]', String(payload.accept_late));
  }
  if (payload.session_id) {
    form.append('assignment[session_id]', String(payload.session_id));
  }
  if (payload.copy_of) form.append('copy_of', payload.copy_of);
  if (payload.bank_item_id) {
    form.append('bank_item_id', String(payload.bank_item_id));
  }
  if (payload.rubric_id) {
    form.append('assignment[rubric_id]', String(payload.rubric_id));
  }
  payload.attachments?.forEach((file) =>
    form.append('assignment[attachments][]', file, file.name),
  );
  if (payload.material_ids) {
    // An empty list still has to reach Rails to clear the picks
    const ids = payload.material_ids.length ? payload.material_ids : [''];
    ids.forEach((id) => form.append('assignment[material_ids][]', String(id)));
  }
  return form;
};

const submissionFormData = (payload: SubmissionPayload): FormData => {
  const form = new FormData();
  form.append('submission[body]', payload.body ?? '');
  payload.files?.forEach((file) =>
    form.append('submission[files][]', file, file.name),
  );
  return form;
};

/**
 * The current user's assignments, a page at a time: a tutor gets the ones
 * they set, a student (or parent) their own. What waits on the viewer comes
 * first (a tutor's answers to review, a student's homework to do, late ones
 * first), then other open ones by due date, then reviewed ones newest first.
 * `fetchNextPage` loads the next page; `total` counts them all.
 *
 * @param filters - Optional status / student / course / title filters
 * @param pageSize - How many a page holds (the assign form's "start from a
 *   past homework" picker takes more, in one request)
 */
export function useAssignments(
  filters: AssignmentFilters = {},
  {
    pageSize = ASSIGNMENTS_PAGE_SIZE,
    headers,
  }: {
    pageSize?: number;
    /** A parent's course card names its child (X-Child-Id) */
    headers?: Record<string, string>;
  } = {},
) {
  const query = useInfiniteQuery({
    queryKey: [...queryKeys.assignments.list(filters), pageSize],
    initialPageParam: 1,
    queryFn: async ({ pageParam }): Promise<AssignmentsPage> => {
      const response = await get('/assignments', {
        params: {
          ...filters,
          per_page: pageSize,
          page: pageParam,
        },
        config: { headers },
      });
      const { data } = response.data as { data: Assignment[] };
      const total = Number(response.headers['total-count']) || data.length;
      const totalPages = Number(response.headers['total-pages']) || 1;
      return { data, total, page: pageParam, totalPages };
    },
    getNextPageParam: (last) =>
      last.page < last.totalPages ? last.page + 1 : undefined,
    staleTime: 60 * 1000,
  });
  const pages = query.data?.pages;
  const assignments = useMemo(
    () => (pages ?? []).flatMap((page) => page.data),
    [pages],
  );
  return { ...query, assignments, total: pages?.[0]?.total ?? 0 };
}

/**
 * One assignment by slug. For a student the server stamps `opened_at`.
 *
 * @param slug - The assignment slug, e.g. "HW-12345678"
 */
export function useAssignment(slug: string | undefined) {
  return useQuery({
    queryKey: queryKeys.assignments.detail(slug ?? ''),
    queryFn: async () => {
      const response = await get(`/assignments/${slug}`);
      return response.data.data as Assignment;
    },
    enabled: !!slug,
    staleTime: 30 * 1000,
  });
}

/**
 * Tutor: assign homework to a student (multipart, attachments optional)
 */
export function useCreateAssignment() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (payload: AssignmentPayload) => {
      const response = await post('/assignments', assignmentFormData(payload));
      return response.data.data as Assignment;
    },
    onSuccess: refreshAssignments(queryClient),
  });
}

/**
 * Tutor: the same homework for several students (1 to 30); all are made
 * or none. Shared materials are not picked here.
 */
export function useBulkAssign() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ student_ids, ...payload }: BulkAssignmentPayload) => {
      const form = assignmentFormData(payload);
      student_ids.forEach((id) => form.append('student_ids[]', String(id)));
      const response = await post('/assignments/bulk', form);
      return response.data.data as Assignment[];
    },
    onSuccess: refreshAssignments(queryClient),
  });
}

/**
 * Tutor: send handed-in work back with a note on what to change; it opens
 * again for the student to hand in once more
 */
export function useRequestChanges() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ slug, note }: { slug: string; note: string }) => {
      const response = await post(`/assignments/${slug}/request_changes`, {
        note,
      });
      return response.data.data as Assignment;
    },
    onSuccess: refreshAssignments(queryClient),
  });
}

/**
 * How many of the viewer's homework are to do, late, handed in, reviewed
 * and sent back (a tutor's, a student's or a parent's children's)
 */
export function useAssignmentSummary(enabled = true) {
  return useQuery({
    queryKey: queryKeys.assignments.summary(),
    queryFn: async () => {
      const response = await get('/assignments/summary');
      return response.data.data as AssignmentSummary;
    },
    enabled,
    staleTime: 60 * 1000,
  });
}

/**
 * Tutor: edit an assignment's fields (same payload as creation)
 */
export function useUpdateAssignment() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      slug,
      ...payload
    }: AssignmentPayload & { slug: string }) => {
      const response = await patch(
        `/assignments/${slug}`,
        assignmentFormData(payload),
      );
      return response.data.data as Assignment;
    },
    onSuccess: refreshAssignments(queryClient),
  });
}

/**
 * Tutor: delete an assignment; only allowed while nothing was submitted
 */
export function useDeleteAssignment() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (slug: string) => {
      await remove(`/assignments/${slug}`);
      return slug;
    },
    onSuccess: refreshAssignments(queryClient),
  });
}

/**
 * Student: create or replace the submission while the assignment is not
 * yet reviewed. Returns the full assignment.
 */
export function useSubmitAssignment() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      slug,
      childId,
      ...payload
    }: SubmissionPayload & {
      slug: string;
      /** A parent hands in for this child, whichever one is picked on the site */
      childId?: number;
    }) => {
      const response = await post(
        `/assignments/${slug}/submission`,
        submissionFormData(payload),
        childId ? { headers: { 'X-Child-Id': String(childId) } } : {},
      );
      return response.data.data as Assignment;
    },
    onSuccess: refreshAssignments(queryClient),
  });
}

/**
 * Tutor: save a draft review (release=false) or release it to the student
 * (release=true). Returns the full assignment.
 */
export function useReviewAssignment() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      slug,
      ...review
    }: ReviewPayload & { slug: string }) => {
      const response = await patch(`/assignments/${slug}/review`, { review });
      return response.data.data as Assignment;
    },
    onSuccess: refreshAssignments(queryClient),
  });
}

/**
 * Student or parent: "Got it" on released feedback; the tutor sees when.
 * Returns the full assignment.
 */
export function useMarkFeedbackRead() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (slug: string) => {
      const response = await post(`/assignments/${slug}/feedback_read`, {});
      return response.data.data as Assignment;
    },
    onSuccess: refreshAssignments(queryClient),
  });
}

/**
 * Reply under released feedback (student, parent or tutor; up to 2000
 * characters). The other side is told in the lesson chat; a student's or
 * parent's reply also marks the feedback read. Returns the full assignment.
 */
export function useReplyToFeedback() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ slug, body }: { slug: string; body: string }) => {
      const response = await post(`/assignments/${slug}/replies`, { body });
      return response.data.data as Assignment;
    },
    onSuccess: refreshAssignments(queryClient),
  });
}

/**
 * The tutor's notes on one answer file, a record per page. The student,
 * their parents and the tutor read them as soon as the tutor saves.
 */
export function useFileNotes(
  slug: string,
  attachmentId: number,
  enabled = true,
) {
  return useQuery({
    queryKey: [
      ...queryKeys.assignments.detail(slug),
      'file-notes',
      attachmentId,
    ],
    queryFn: async () => {
      const response = await get(`/assignments/${slug}/file_notes`, {
        params: { attachment_id: attachmentId },
      });
      return response.data.data as FileNoteRecord[];
    },
    enabled: enabled && !!slug,
    staleTime: 30 * 1000,
  });
}

/**
 * Tutor: save the notes on one page of an answer file, replacing that
 * page's earlier notes (a blank page removes them). The original file is
 * never changed.
 */
export function useSaveFileNote() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      slug,
      attachmentId,
      page,
      data,
    }: {
      slug: string;
      attachmentId: number;
      page: number;
      data: PageMarks;
    }) => {
      const response = await putRequest(`/assignments/${slug}/file_notes`, {
        attachment_id: attachmentId,
        page,
        data,
      });
      return response.data as {
        data: FileNoteRecord | null;
        has_notes: boolean;
      };
    },
    onSuccess: refreshAssignments(queryClient),
  });
}

/**
 * Tutor: the tutor's own rubrics plus the shared ones
 */
export function useRubrics(enabled = true) {
  return useQuery({
    queryKey: queryKeys.rubrics.list(),
    queryFn: async () => {
      const response = await get('/rubrics');
      return response.data as RubricsResponse;
    },
    enabled,
    staleTime: 5 * 60 * 1000,
  });
}

/**
 * Tutor: the ready rubrics to start from (Essay, Problem solving, ...).
 * Picking one fills the new-rubric form; saving it makes the tutor's own.
 */
export function useRubricTemplates(enabled = true) {
  return useQuery({
    queryKey: queryKeys.rubrics.templates(),
    queryFn: async () => {
      const response = await get('/rubrics/templates');
      return response.data as RubricsResponse;
    },
    enabled,
    staleTime: 30 * 60 * 1000,
  });
}

/**
 * Tutor: create a rubric to grade assignments against
 */
export function useCreateRubric() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (rubric: RubricPayload) => {
      const response = await post('/rubrics', { rubric });
      return response.data.data as Rubric;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.rubrics.all });
    },
  });
}

/**
 * Pull a readable message out of an API error response
 */
export const assignmentErrorMessage = (
  error: unknown,
  fallback: string,
): string => {
  const data = (error as { response?: { data?: unknown } })?.response?.data;
  if (data && typeof data === 'object') {
    const errors = (data as { errors?: unknown }).errors;
    if (Array.isArray(errors) && errors.length) return errors.join(', ');
    const message = (data as { error?: unknown }).error;
    if (typeof message === 'string') return message;
  }
  return fallback;
};

/** Open and past due, with nothing handed in yet */
export const isOverdue = (assignment: Assignment, now = new Date()) =>
  assignment.status === 'assigned' && new Date(assignment.due_at) < now;
