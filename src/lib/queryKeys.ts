/**
 * Centralized query keys for TanStack Query
 * Using factory pattern for type-safe, predictable query keys
 */

import type { AssignmentCounts } from '../hooks/useAssignments';

// Type definitions for query filters
export interface UserFilters {
  role?: string;
  status?: string;
  search?: string;
}

export interface PaginationParams {
  pageNumber?: number;
  pageSize?: number;
}

export interface SessionFilters {
  /** A session status, or "upcoming": booked or on now, and not over */
  status?: string;
  tutor_id?: number;
  student_id?: number;
  /** Every child of one family (a tutor filtering by parent) */
  family_id?: number;
  grade_subject_id?: number;
  /** Moments (ISO): from this one, and before that one */
  starts_from?: string;
  starts_before?: string;
  pageNumber?: number;
  pageSize?: number;
}

export interface CalendarParams {
  userId: number;
  from: string;
  to: string;
}

export interface AvailabilityParams {
  instructorId?: number;
  from?: string;
  to?: string;
  status?: string;
  a?: string; // Query parameter used in availability endpoint
  end_time?: string;
  [key: string]: any; // Allow additional dynamic params
}

export interface AssignmentFilters {
  status?: string;
  /** A summary tile: lists exactly what the tile counts */
  filter?: keyof AssignmentCounts;
  student_id?: number;
  grade_subject_id?: number;
  /** Words in the title */
  q?: string;
}

/** The tutor's homework bank: words, a category (or 'none') and a course */
export interface BankItemFilters {
  q?: string;
  category_id?: number | 'none';
  grade_subject_id?: number;
}

export interface MaterialFilters {
  student_id?: number;
  tutor_id?: number;
  /** A course card: that course's files and the pair's files for any course */
  course_id?: number;
}

export const queryKeys = {
  // User/Instructor keys
  users: {
    all: ['users'] as const,
    lists: () => [...queryKeys.users.all, 'list'] as const,
    list: (filters?: UserFilters) =>
      [...queryKeys.users.lists(), filters] as const,
    details: () => [...queryKeys.users.all, 'detail'] as const,
    detail: (id: number) => [...queryKeys.users.details(), id] as const,
    profile: () => [...queryKeys.users.all, 'profile'] as const,
  },

  // Instructor-specific keys
  instructors: {
    all: ['instructors'] as const,
    lists: () => [...queryKeys.instructors.all, 'list'] as const,
    list: (params?: PaginationParams) =>
      [...queryKeys.instructors.lists(), params] as const,
    details: () => [...queryKeys.instructors.all, 'detail'] as const,
    detail: (id: number) => [...queryKeys.instructors.details(), id] as const,
  },

  // Session keys
  sessions: {
    all: ['sessions'] as const,
    lists: () => [...queryKeys.sessions.all, 'list'] as const,
    list: (params?: PaginationParams | SessionFilters) =>
      [...queryKeys.sessions.lists(), params] as const,
    infinite: (filters?: SessionFilters) =>
      [...queryKeys.sessions.all, 'infinite', filters] as const,
    details: () => [...queryKeys.sessions.all, 'detail'] as const,
    detail: (id: number) => [...queryKeys.sessions.details(), id] as const,
    /** The times a lesson could move to */
    moveOptions: (id: number) =>
      [...queryKeys.sessions.all, 'move-options', id] as const,
  },

  // Proposals to move one lesson (either side proposes, the other answers)
  rescheduleRequests: {
    all: ['reschedule_requests'] as const,
    list: (box: string, tab: string) =>
      [...queryKeys.rescheduleRequests.all, 'list', box, tab] as const,
  },

  // The lines under the bell
  notifications: {
    all: ['notifications'] as const,
    lists: () => [...queryKeys.notifications.all, 'list'] as const,
    list: (filter: string) =>
      [...queryKeys.notifications.lists(), filter] as const,
    unread: () => [...queryKeys.notifications.all, 'unread'] as const,
  },

  // Pauses on packages
  freezes: {
    all: ['freezes'] as const,
    list: () => [...queryKeys.freezes.all, 'list'] as const,
  },

  // Proposals to change a package's weekly times
  scheduleChanges: {
    all: ['schedule_change_requests'] as const,
    list: (box: string, tab: string) =>
      [...queryKeys.scheduleChanges.all, 'list', box, tab] as const,
    // The times a package's lessons can move to, by lesson length
    openings: (packageId: number, durationMinutes: number) =>
      [
        ...queryKeys.scheduleChanges.all,
        'openings',
        packageId,
        durationMinutes,
      ] as const,
  },

  // Lesson conversations: what the viewer can do from the chat
  chat: {
    all: ['chat'] as const,
    actions: (channelId: string) =>
      [...queryKeys.chat.all, 'actions', channelId] as const,
  },

  // Calendar/Availability keys
  calendar: {
    all: ['calendar'] as const,
    slots: () => [...queryKeys.calendar.all, 'slots'] as const,
    userSlots: (params: CalendarParams) =>
      [...queryKeys.calendar.slots(), params] as const,
    availabilities: () =>
      [...queryKeys.calendar.all, 'availabilities'] as const,
    nextWeek: () => [...queryKeys.calendar.all, 'nextWeek'] as const,
    availability: (params: AvailabilityParams) =>
      [...queryKeys.calendar.availabilities(), params] as const,
  },

  // Package keys
  mySalary: {
    all: ['mySalary'] as const,
    month: (month: string) => [...queryKeys.mySalary.all, month] as const,
    rates: () => [...queryKeys.mySalary.all, 'rates'] as const,
  },
  packages: {
    all: ['packages'] as const,
    lists: () => [...queryKeys.packages.all, 'list'] as const,
    list: (params?: PaginationParams) =>
      [...queryKeys.packages.lists(), params] as const,
    infinite: (params?: PaginationParams) =>
      [...queryKeys.packages.all, 'infinite', params] as const,
    details: () => [...queryKeys.packages.all, 'detail'] as const,
    /** Paid courses still waiting for their tutor */
    waiting: () => [...queryKeys.packages.all, 'waiting'] as const,
    detail: (id: number) => [...queryKeys.packages.details(), id] as const,
    /** The limits of a pause and the lessons it would cancel */
    freezeOptions: (id: number, range: unknown) =>
      [...queryKeys.packages.all, 'freeze-options', id, range] as const,
    /** The tutor's open weekly starts, to set a package's first times */
    weeklyOpenings: (id: number) =>
      [...queryKeys.packages.all, 'weekly-openings', id] as const,
  },

  // Grade Subject keys
  gradeSubjects: {
    all: ['grade_subjects'] as const,
  },

  // Online payments (renewals through the hosted checkout)
  payments: {
    all: ['payments'] as const,
    list: () => [...queryKeys.payments.all, 'list'] as const,
    details: () => [...queryKeys.payments.all, 'detail'] as const,
    detail: (slug: string) => [...queryKeys.payments.details(), slug] as const,
    options: (packageId: number) =>
      [...queryKeys.payments.all, 'options', packageId] as const,
    familyOptions: () => [...queryKeys.payments.all, 'family-options'] as const,
    open: () => [...queryKeys.payments.all, 'open'] as const,
  },

  // The buy wizard: tutors for a course with prices, and the sizes for one
  purchases: {
    all: ['purchases'] as const,
    tutors: (search: unknown) =>
      [...queryKeys.purchases.all, 'tutors', search] as const,
    options: (params: unknown) =>
      [...queryKeys.purchases.all, 'options', params] as const,
  },

  // The tutor's feedback after a free trial
  trialFeedbacks: {
    all: ['trial_feedbacks'] as const,
    list: () => [...queryKeys.trialFeedbacks.all, 'list'] as const,
    due: () => [...queryKeys.trialFeedbacks.all, 'due'] as const,
    detail: (sessionId: number) =>
      [...queryKeys.trialFeedbacks.all, 'session', sessionId] as const,
  },

  // Feedback every few lessons: the tutor's progress report, the family's rating
  feedbackRounds: {
    all: ['feedback_rounds'] as const,
    list: (filter: string) =>
      [...queryKeys.feedbackRounds.all, 'list', filter] as const,
    detail: (id: number) =>
      [...queryKeys.feedbackRounds.all, 'detail', id] as const,
    myRating: () => [...queryKeys.feedbackRounds.all, 'my_rating'] as const,
  },

  // Session request keys (students asking support to schedule sessions)
  sessionRequests: {
    all: ['session_requests'] as const,
    list: (status?: string) =>
      [...queryKeys.sessionRequests.all, 'list', status] as const,
  },

  // Homework assignment keys (tutor assigns, student submits, tutor reviews)
  assignments: {
    all: ['assignments'] as const,
    lists: () => [...queryKeys.assignments.all, 'list'] as const,
    list: (filters?: AssignmentFilters) =>
      [...queryKeys.assignments.lists(), filters] as const,
    details: () => [...queryKeys.assignments.all, 'detail'] as const,
    detail: (slug: string) =>
      [...queryKeys.assignments.details(), slug] as const,
    summary: () => [...queryKeys.assignments.all, 'summary'] as const,
  },

  // The tutor's homework bank and its categories
  homeworkBank: {
    all: ['homework-bank'] as const,
    items: (filters?: BankItemFilters) =>
      [...queryKeys.homeworkBank.all, 'items', filters] as const,
    categories: () => [...queryKeys.homeworkBank.all, 'categories'] as const,
  },

  // Materials page: files a tutor and a student share
  materials: {
    all: ['materials'] as const,
    list: (filters?: MaterialFilters) =>
      [...queryKeys.materials.all, 'list', filters] as const,
    contacts: () => [...queryKeys.materials.all, 'contacts'] as const,
  },

  // Rubric keys (the tutor's own rubrics plus shared ones)
  rubrics: {
    all: ['rubrics'] as const,
    list: () => [...queryKeys.rubrics.all, 'list'] as const,
    // The ready rubrics a tutor can start from
    templates: () => [...queryKeys.rubrics.all, 'templates'] as const,
  },

  // AI Teaching Assistant keys (tutor only), per student and course
  coach: {
    all: ['coach'] as const,
    students: () => [...queryKeys.coach.all, 'students'] as const,
    insights: () => [...queryKeys.coach.all, 'insight'] as const,
    insight: (studentId: number, courseId: number) =>
      [...queryKeys.coach.insights(), studentId, courseId] as const,
    allPlans: () => [...queryKeys.coach.all, 'plans'] as const,
    plans: (studentId: number, courseId: number) =>
      [...queryKeys.coach.allPlans(), studentId, courseId] as const,
    plan: (id: number) => [...queryKeys.coach.all, 'plan', id] as const,
    allHomework: () => [...queryKeys.coach.all, 'homework'] as const,
    homework: (studentId: number, courseId: number) =>
      [...queryKeys.coach.allHomework(), studentId, courseId] as const,
    me: () => [...queryKeys.coach.all, 'me'] as const,
  },
} as const;
