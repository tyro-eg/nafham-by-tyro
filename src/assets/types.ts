/**
 * API Error structure from backend
 * Used consistently across all hooks for error handling
 */
export interface ApiError {
  response?: {
    data?: {
      error?: string;
      errors?: string[];
    };
  };
  message?: string;
}

/**
 * Authentication API response headers
 * Extracted from Axios response headers during sign in/sign up
 */
export interface AuthHeaders {
  'access-token'?: string;
  'refresh-token'?: string;
  'expire-at'?: string;
  [key: string]: string | number | boolean | string[] | null | undefined;
}

export type TutorReview = {
  id: number;
  student: string;
  rating: number;
  text: string;
  created_at: string;
};

/** Whether the signed-in student may book a free trial with a tutor (GET /tutors) */
export type FreeTrial = {
  enabled: boolean;
  claimed: boolean;
  /** How long the trial lasts, in whole 30-minute slots */
  minutes?: number;
};

export type TutorPackage = {
  id: number;
  type: string;
  minutes: number;
  time_in_hours: number;
  rate: number;
  offline_rate: number;
  tutor_user_id: number;
  deleted_at?: string;
};

export type GradeSubject = {
  id: number;
  full_course_name: string;
  created_at: string;
  updated_at: string;
  curriculum: {
    id: number;
    name: string;
  };
  grade: {
    id: number;
    name: string;
  };
  subject: {
    id: number;
    name: string;
  };
  /** Optional course variants (e.g. IGCSE O Level / A Level, Cambridge / Edexcel) */
  sub_curriculum?: { id: number; name: string; position?: number } | null;
  exam_board?: { id: number; name: string } | null;
};

export type PackageStudent = {
  id: number;
  country_code: string;
  created_at: string;
  email: string;
  first_name: string;
  last_name: string;
  nationality: string;
  phone_number: string;
  type: 'Student';
  updated_at: string;
  avatar?: string;
};

export type PackageTutor = {
  id: number;
  created_at: string;
  email: string;
  first_name: string;
  last_name: string;
  phone_number: string;
  type: 'Tutor';
  updated_at: string;
  avatar?: string;
  average_rating?: number;
  number_of_reviews?: number;
};

export type Package = {
  id: number;
  amount_paid: number;
  amount_paid_currency?: string;
  created_at: string;
  grade_subject: GradeSubject;
  initial_hours: number;
  original_hours: number;
  package_type: 'private_session' | 'trial_session' | 'group_course';
  payment_method: string;
  remaining_hours: number;
  slug: string;
  source: string;
  student: PackageStudent;
  tutor: PackageTutor;
  /** The tutor's hourly rate: only on the tutor's own list */
  tutor_rate?: number;
  /** ISO code of the tutor rate, always EGP today */
  tutor_rate_currency?: string;
  /** When the family was last told the package is low on hours */
  renewal_nudged_at?: string | null;
  updated_at: string;
  /** This purchase plus its top-ups */
  amount_paid_total?: number;
  /** The last edit, top-up or session on the package */
  last_activity_at?: string;
  /** Hours explained: taught or missed, booked, and still free to book */
  hours?: PackageHours;
  /** The purchase, top-ups and hours moved in, oldest first */
  purchases?: PackagePurchase[];
  /** The usual weekly times (UTC entries), saved on the package or worked out from its lessons */
  usual_times?: {
    wday: number;
    minute_of_day: number;
    duration_minutes: number;
  }[];
  /** A pause running or about to start */
  freeze?: {
    id: number;
    slug: string;
    status: 'scheduled' | 'active';
    starts_on: string;
    ends_on: string;
    resumes_on: string;
    reason?: string | null;
    /** kept: the usual times stay the student's; released: over 14 days */
    hold_mode?: 'kept' | 'released' | 'legacy';
    /** Times inside the pause given to another student meanwhile */
    lent_times?: string[];
  } | null;
  /** The viewer (student or parent) may set the first weekly times */
  can_set_weekly_times?: boolean;
  /** The tutor said no to the times the family picked: our team is finding
   * others with them */
  weekly_times_with_support?: boolean;
  /** An open proposal to change the weekly times */
  pending_schedule_change?: {
    id: number;
    slug: string;
    /** A new student's first weekly times, picked when buying */
    kind?: 'change' | 'first_times';
    proposer_role: 'student' | 'tutor';
    pattern: {
      wday: number;
      minute_of_day: number;
      duration_minutes: number;
    }[];
    effective_from: string;
    /** First times nothing is booked on yet: they wait for a yes */
    asked?: boolean;
    /** First times: until when the tutor can confirm the short-notice lessons */
    expires_at: string;
    /** First times: lessons within 48 hours the tutor still has to confirm */
    short_notice_starts?: string[];
  } | null;
  /**
   * The 14-day renewal hold: every hour used and the last lesson done, so
   * the usual weekly times are kept until expires_at for the family to renew
   */
  renewal_hold?: {
    starts_at: string;
    expires_at: string;
    pattern: {
      wday: number;
      minute_of_day: number;
      duration_minutes: number;
    }[];
    renewed_at?: string | null;
  } | null;
  /**
   * After a hold let the usual times go, the tutor has filled them all
   * (17 Dec 2026): the card offers tutors free then (GET /packages/:id/no_room).
   * Only on the family's own list.
   */
  no_room?: import('../hooks/useNoRoom').NoRoomSummary | null;
  /**
   * The family moved the course to another tutor after the hold or pause
   * let this package's times go (18 Dec 2026): it is not renewed, so the
   * card offers no Renew. Only on the family's own list.
   */
  replaced_by?: { package_id: number; tutor_name: string | null } | null;
};

export type PackageHours = {
  bought: number;
  moved_out: number;
  used: number;
  scheduled: number;
  unscheduled: number;
  /** Hours the cancellation policy took for late changes by the family */
  charged?: number;
  /** The part of charged only on hold, until the team decides about a cancelled long session */
  held?: number;
  /** Hours approved refunds took off */
  refunded?: number;
  /** Hours added or taken outside a sale (may be negative) */
  granted?: number;
  consistent: boolean;
};

export type PackagePurchase = {
  kind: 'purchase' | 'top_up' | 'moved_in';
  at: string;
  hours: number;
  tutor_name?: string;
};

export type Schedule = {
  id: number;
  from: string;
  to: string;
  status: string;
  tutor_id: number;
  session_id: number | null;
  deleted: boolean;
  created_at: string;
  updated_at: string;
};

export type Field = {
  id: number;
  full_course_name: string;
  created_at: string;
  updated_at: string;
};

export type Instructor = {
  id: number;
  /** Takes free-trial requests outside their published times */
  wants_students?: boolean;
  available?: boolean;
  online?: boolean;
  rate_to_display?: number;
  number_of_reviews?: number;
  average_rating?: number;
  /** Lessons and hours taught, and students taught (the profile page only) */
  number_of_sessions?: number;
  number_of_hours?: number;
  number_of_students?: number;
  instructor_fields?: string[];
  tutor_fields?: (string | number)[][];
  tutor_reviews?: TutorReview[];
  free_trial?: FreeTrial;
  tutor_packages?: TutorPackage[];
  time_slots?: Schedule[];
  grade_subjects?: Field[];
  type: 'Tutor' | 'Student';
  bio?: string;
  avatar?: string;
  video_url?: string;
  email: string;
  first_name: string;
  last_name: string;
  phone_number: string;
  recommended: boolean;
  // Only on the instructor's own profile: teaching preferences and progress
  target_students?: number | null;
  accepting_new_students?: boolean;
  same_day_trials?: boolean;
  /** The standing backup room for lessons Zoom cannot host (Meet, Zoom, Teams) */
  backup_meeting_link?: string | null;
  active_students_count?: number;
  target_progress?: number | null;
  updated_at: string;
  created_at: string;
};

export type InstructorProfile = {
  id: number;
  avatar: string;
  bio: string;
  created_at: string;
  email: string;
  first_name: string;
  last_name: string;
  phone_number: string;
  recommended: boolean;
  type: 'Tutor' | 'Student';
  updated_at: string;
  video_url: string;
};

export type CurrentUser = {
  id: number;
  avatar?: string;
  bio?: string;
  created_at: string;
  email: string;
  first_name: string;
  last_name: string;
  phone_number: string;
  type: 'Tutor' | 'Student' | 'Parent';
  updated_at: string;
  email_confirmed?: boolean;
  /** Families: the country picked for lesson times (IANA), null until then */
  time_zone?: string | null;
  /** The zone of the account's country */
  account_time_zone?: string | null;
  /** Parents: the family and the children they can pick */
  family_id?: number;
  children?: Array<{
    id: number;
    first_name: string;
    last_name: string;
    login_enabled: boolean;
    email: string | null;
  }>;
  grade_subjects?: Array<{
    id: number;
    created_at: string;
    full_course_name: string;
    updated_at: string;
  }>;
  previous_sessions_count?: number;
  /** Sessions that drew on a package: taught, or missed and charged */
  completed_sessions_count?: number;
  cancelled_sessions_count?: number;
  recommended?: boolean;
  /** Tutors: takes free-trial requests outside their published times */
  wants_students?: boolean;
  unscheduled_hours?: number;
  upcoming_sessions_count?: number;
  video_url?: string;
};

/** A lesson's pause: its days, and the day the student is back (YYYY-MM-DD) */
export type PausedDates = {
  from: string;
  until: string;
  returns_on: string;
};

export type SessionType = {
  id: number;
  created_at: string;
  end_time: string;
  grade_subject: {
    id: number;
    created_at: string;
    full_course_name: string;
    updated_at: string;
  };
  session_type: 'regular' | 'trial' | 'group';
  start_time: string;
  status:
    | 'open'
    | 'scheduled'
    | 'completed'
    | 'missed'
    | 'cancelled'
    | 'canceled';
  /** Who booked it: support from the admin panel, or the student (free trials) */
  booked_by?: 'admin' | 'student';
  /** Who cancelled it (the side) and why, once cancelled */
  cancelled_at?: string | null;
  cancelled_by?: 'student' | 'tutor' | 'admin' | 'system' | null;
  cancellation_reason?: string | null;
  cancellation_note?: string | null;
  /**
   * Who didn't turn up; null when it wasn't missed or nobody knows yet.
   * "tutor" is told to that tutor only: their no-show is kept as cancelled
   */
  missed_by?: 'student' | 'tutor' | null;
  /** Off the calendar because its course is paused, not cancelled */
  paused?: PausedDates | null;
  /** How many times it was moved, and its first time when it was */
  rescheduled_count?: number;
  rescheduled_from?: string | null;
  /** What this viewer may do now (SessionPolicy) */
  can_cancel?: boolean;
  /** Whether the pair may chat: once the family has paid, not after a free trial */
  can_message?: boolean;
  can_propose_move?: boolean;
  /** The tutor may add or replace the lesson's meeting link (30 min before until the end) */
  can_set_meeting_link?: boolean;
  /** The student side may say the link isn't working (while Join is open) */
  can_report_link_problem?: boolean;
  /** No Zoom room and no link at all: the tutor is asked to add one */
  needs_meeting_link?: boolean;
  /** The link typed for the lesson (tutor's view only) */
  meeting_link?: string | null;
  /** When the student last said the link isn't working */
  link_problem_reported_at?: string | null;
  /**
   * The cancellation policy if this viewer cancelled or moved the lesson now
   * (null once it can't be changed): the family's charge, or the free time
   * the student would get from the tutor's late change
   */
  change_terms?: {
    side: 'family' | 'tutor';
    notice_hours: number;
    hours: number;
    percent: number;
    charge: boolean;
    compensation: boolean;
    /** Changing it now waits for the team; one over 2 hours is still free to move early */
    team_decides?: boolean;
  } | null;
  /** What the policy booked for this lesson: charges (negative hours) or free time */
  policy_adjustments?: { category: string; hours: number; at: string }[];
  /** The open proposal to move this lesson, if any */
  pending_reschedule_request?: {
    id: number;
    slug: string;
    proposer_role: 'student' | 'tutor';
    proposed_by_first_name: string;
    options: { start_time: string; end_time: string }[];
    note?: string | null;
    expires_at: string;
    /** The viewer's side proposed it */
    mine: boolean;
  } | null;
  /** What this session pays the tutor per hour, decided by the backend; null while unpriced */
  tutor_rate?: number | null;
  tutor_rate_currency?: string;
  student: {
    id: number;
    created_at: string;
    email: string;
    first_name: string;
    last_name: string;
    phone_number: string;
    type: 'Student' | 'Tutor';
    updated_at: string;
    image: string;
  };
  tutor: {
    id: number;
    created_at: string;
    email: string;
    first_name: string;
    last_name: string;
    phone_number: string;
    type: 'Tutor' | 'Student';
    updated_at: string;
    image: string;
    rating: number;
    reviews: number;
  };
  updated_at: string;
  session_link: string;
  /** zoom | manual | none: where the join link leads */
  meeting_provider?: 'zoom' | 'manual' | 'none';
  /** Over, but not yet closed from attendance or by support */
  awaiting_confirmation?: boolean;
  /** AI Teaching Assistant: where the recording is in the pipeline */
  recording_status?: 'pending' | 'processing' | 'ready' | 'failed' | null;
  /** AI Teaching Assistant: a lesson note exists */
  note_status?: 'ready' | null;
  /** AI Teaching Assistant: the plan for this session */
  plan_status?: 'draft' | 'accepted' | null;
  /** Free trials only: the tutor's feedback is written, or still owed */
  trial_feedback_status?: 'written' | 'due' | null;
};
