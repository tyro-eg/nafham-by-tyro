import type { CheckoutLine } from '../../hooks/usePayments';
import {
  emptySchedule,
  LESSONS_PER_WEEK,
  scheduleIsEmpty,
  type WeeklySchedule,
} from '../../lib/weekly-schedule';
import { toPattern, type TutorOpening } from './pick-times';
import { clockZone } from '../../lib/clock';

/** The wizard's steps, in order; a parent first says which child it is for */
export const STEPS = [
  'who',
  'what',
  'when',
  'tutors',
  'times',
  'hours',
  'basket',
] as const;
export type Step = (typeof STEPS)[number];
export const stepsFor = (parent: boolean): readonly Step[] =>
  parent ? STEPS : STEPS.filter((step) => step !== 'who');

/** Who teaches: a tutor the parent picked, a tutor Nafham will match, or
 * the package the child already has with that tutor, renewed instead */
export type TutorChoice =
  | { kind: 'tutor'; tutorId: number; tutorName: string }
  | { kind: 'match' }
  | {
      kind: 'renewal';
      packageId: number;
      tutorName: string;
      /** The package's own course: the grade picked on the course step may
       * be another grade of the same field */
      courseName?: string;
    };

/** One line of the basket, priced when it was added; the server prices it
 * again at checkout and refuses when the total moved */
export interface BasketLine {
  key: string;
  studentId: number;
  studentName: string;
  courseId: number;
  courseName: string;
  examBoardId?: number;
  examBoardName?: string;
  choice: TutorChoice;
  hours: number;
  price: number;
  vat: number;
  floorPrice: number;
  schedule: WeeklySchedule;
  /** The tutor's weekly times picked for this line (with a chosen tutor) */
  times?: TutorOpening[];
  /** Every size this line could be, priced when it was added, so the
   * basket can change the hours without going back */
  sizes?: LineSize[];
  /** The usual price before the offer, when the hours step showed one */
  listPrice?: number;
}

/** One size of a basket line, as the hours step priced it */
export interface LineSize {
  hours: number;
  price: number;
  listPrice?: number;
  vat: number;
  floorPrice: number;
}

/** Everything the payer has picked so far */
export interface BuyDraft {
  step: Step;
  childId?: number;
  courseId?: number;
  examBoardId?: number;
  schedule: WeeklySchedule;
  choice?: TutorChoice;
  /** The chosen tutor's weekly times, picked from their openings */
  times?: TutorOpening[];
  hours?: number;
  basket: BasketLine[];
  /** The currency and VAT rule of the lines in the basket, from their quotes */
  pricing?: { currency: string; vatApplies: boolean; vatRatePercent: number };
  /** The payment this basket was sent to pay; the basket stays until it is paid */
  checkoutSlug?: string;
  /** The line just added: going back and changing the picks replaces it
   * instead of adding a second line; "Add another" starts a new one */
  editingKey?: string;
}

export const MAX_LINES = 12;

const DRAFT_KEY = 'tyro.buyDraft';

export const emptyDraft = (): BuyDraft => ({
  step: 'what',
  schedule: emptySchedule(),
  basket: [],
});

/** A draft older than this starts again: its prices and offers have moved */
export const DRAFT_TTL_MS = 7 * 24 * 60 * 60 * 1000;

/** What is stored: the draft and when it was last saved */
type StoredDraft = Partial<BuyDraft> & { savedAt?: number };

/**
 * The draft survives a reload, a new tab, a few days away and the trip to
 * Nomod's page, per payer. It is only emptied once its payment went
 * through (settleCheckout), so a cancelled or declined payment comes back
 * to the same basket.
 */
export const loadDraft = (
  userId: number,
  now: number = Date.now(),
): BuyDraft => {
  try {
    const raw = localStorage.getItem(`${DRAFT_KEY}.${userId}`);
    if (!raw) return emptyDraft();
    const { savedAt, ...saved } = JSON.parse(raw) as StoredDraft;
    if (typeof savedAt !== 'number' || now - savedAt > DRAFT_TTL_MS) {
      return emptyDraft();
    }
    const draft = { ...emptyDraft(), ...saved };
    if (!STEPS.includes(draft.step)) draft.step = 'what';
    if (!Array.isArray(draft.basket)) draft.basket = [];
    return draft;
  } catch {
    return emptyDraft();
  }
};

export const saveDraft = (
  userId: number,
  draft: BuyDraft,
  now: number = Date.now(),
) => {
  try {
    const stored: StoredDraft = { ...draft, savedAt: now };
    localStorage.setItem(`${DRAFT_KEY}.${userId}`, JSON.stringify(stored));
  } catch {
    // Private mode or storage full: the wizard still works for this page
  }
};

export const clearDraft = (userId: number) => {
  try {
    localStorage.removeItem(`${DRAFT_KEY}.${userId}`);
  } catch {
    // Nothing to clear
  }
};

/** Payment statuses where the money was taken: the basket is bought */
const MONEY_TAKEN = [
  'paid',
  'fulfilled',
  'needs_review',
  'refunded',
  'partially_refunded',
  'disputed',
];
/** Still on Nomod's page (or abandoned there): nothing decided yet */
const STILL_OPEN = ['created', 'pending'];

/**
 * The draft once its checkout has this status: emptied when the money was
 * taken, kept (without the finished checkout) when the payment failed, was
 * cancelled or ran out, and untouched while it is still open.
 */
export const draftAfterCheckout = (
  draft: BuyDraft,
  status: string,
): BuyDraft => {
  if (MONEY_TAKEN.includes(status)) return emptyDraft();
  if (STILL_OPEN.includes(status)) return draft;
  const { checkoutSlug: _done, ...rest } = draft;
  return rest;
};

/**
 * The same, for a draft open in the wizard: a paid basket is emptied, but
 * the child and course being picked right now (from a link, say) are kept,
 * and someone who was looking at that basket goes back to the first step.
 */
export const openDraftAfterCheckout = (
  draft: BuyDraft,
  status: string,
  parent: boolean,
): BuyDraft => {
  if (!MONEY_TAKEN.includes(status)) return draftAfterCheckout(draft, status);
  const { checkoutSlug: _done, pricing: _old, ...rest } = draft;
  const first: Step = parent ? 'who' : 'what';
  return {
    ...rest,
    basket: [],
    step: draft.step === 'basket' ? first : draft.step,
  };
};

/**
 * The payment page reports how a checkout ended. Only the draft that was
 * sent to that very payment is touched: paying a renewal leaves a basket
 * of new courses alone.
 */
export const settleCheckout = (
  userId: number,
  slug: string,
  status: string,
) => {
  const draft = loadDraft(userId);
  if (draft.checkoutSlug !== slug) return;
  const next = draftAfterCheckout(draft, status);
  if (next === draft) return;
  if (next.basket.length === 0 && !next.checkoutSlug && next.step === 'what') {
    clearDraft(userId);
  } else {
    saveDraft(userId, next);
  }
};

/** The line as the checkout wants it */
export const toCheckoutLine = (line: BasketLine): CheckoutLine => {
  const { choice } = line;
  if (choice.kind === 'renewal') {
    return { package_id: choice.packageId, hours: line.hours, basis: 'list' };
  }
  const schedule = scheduleIsEmpty(line.schedule) ? undefined : line.schedule;
  if (choice.kind === 'match') {
    return {
      student_id: line.studentId,
      grade_subject_id: line.courseId,
      match: true,
      hours: line.hours,
      exam_board_id: line.examBoardId,
      schedule: line.schedule,
    };
  }
  return {
    student_id: line.studentId,
    grade_subject_id: line.courseId,
    tutor_id: choice.tutorId,
    hours: line.hours,
    exam_board_id: line.examBoardId,
    ...(schedule ? { schedule } : {}),
    ...(line.times?.length ? { pattern: toPattern(line.times) } : {}),
  };
};

/**
 * The picked weekly times belong to one tutor and one weekly range: they
 * are dropped when the tutor or the range changes (or the tutor is no
 * longer the choice), and kept otherwise.
 */
export const reconcileTimes = (prev: BuyDraft, next: BuyDraft): BuyDraft => {
  if (!next.times) return next;
  const sameTutor =
    next.choice?.kind === 'tutor' &&
    prev.choice?.kind === 'tutor' &&
    next.choice.tutorId === prev.choice.tutorId;
  const sameRange =
    next.schedule === prev.schedule &&
    next.courseId === prev.courseId &&
    next.childId === prev.childId;
  if (sameTutor && sameRange) return next;
  const { times: _dropped, ...rest } = next;
  return rest;
};

/**
 * A saved range read on the clock the family is on now: "evening" is their
 * evening after they change the country. Once times are picked it stays as
 * it was searched, so the same openings (the same moments) are on screen,
 * written in the new country's time.
 */
export const onThisClock = (draft: BuyDraft): BuyDraft =>
  draft.times?.length || draft.schedule.time_zone === clockZone()
    ? draft
    : { ...draft, schedule: { ...draft.schedule, time_zone: clockZone() } };

/**
 * A basket line whose tutor times are to be picked again (one was taken, or
 * the payer changed their mind): it leaves the basket and the wizard opens
 * on the times step with its child, course, tutor, range and size, so the
 * tutor's openings are read afresh and the line is added back from there.
 */
export const reopenLineTimes = (
  draft: BuyDraft,
  key: string,
  parent: boolean,
): BuyDraft => {
  const line = draft.basket.find((item) => item.key === key);
  if (!line || line.choice.kind !== 'tutor') return draft;
  const { times: _dropped, ...rest } = draft;
  return {
    ...rest,
    editingKey: undefined,
    step: 'times',
    basket: draft.basket.filter((item) => item.key !== key),
    childId: parent ? line.studentId : draft.childId,
    courseId: line.courseId,
    examBoardId: line.examBoardId,
    schedule: line.schedule,
    choice: line.choice,
    hours: line.hours,
  };
};

/** Adds a line to the basket. It takes the place of the line being changed
 * (replaceKey) and of any line for the same child and course, which can only
 * be bought once in a payment. */
export const withLine = (
  basket: BasketLine[],
  line: BasketLine,
  replaceKey?: string,
): BasketLine[] => {
  const replaced = (item: BasketLine) =>
    item.key === replaceKey ||
    (item.studentId === line.studentId && item.courseId === line.courseId);
  const at = basket.findIndex(replaced);
  const rest = basket.filter((item) => !replaced(item));
  if (at < 0) return [...rest, line];
  rest.splice(at, 0, line);
  return rest;
};

/** The line at another of its sizes (unchanged when it has no such size) */
export const withHours = (line: BasketLine, hours: number): BasketLine => {
  const size = line.sizes?.find((item) => item.hours === hours);
  if (!size) return line;
  return {
    ...line,
    hours: size.hours,
    price: size.price,
    vat: size.vat,
    floorPrice: size.floorPrice,
    listPrice: size.listPrice,
  };
};

/** A course's field (17 Dec 2026): curriculum, subject, level and board,
 * whatever the grade. A child may have a field once in a basket. */
export interface FieldCourse {
  curriculum: { id: number };
  subject: { id: number };
  sub_curriculum?: { id: number } | null;
  exam_board?: { id: number } | null;
}

export const fieldKey = (course: FieldCourse, boardId?: number) =>
  [
    course.curriculum.id,
    course.subject.id,
    course.sub_curriculum?.id ?? '',
    course.exam_board?.id ?? boardId ?? '',
  ].join('|');

/** The child's basket line on the same field, other than the one being
 * changed: the course step refuses a second one */
export const sameFieldLine = (
  basket: BasketLine[],
  courses: (FieldCourse & { id: number })[],
  wanted: {
    studentId: number;
    course: FieldCourse;
    boardId?: number;
    editingKey?: string;
  },
) => {
  const key = fieldKey(wanted.course, wanted.boardId);
  return basket.find((line) => {
    if (line.key === wanted.editingKey || line.studentId !== wanted.studentId)
      return false;
    const course = courses.find((item) => item.id === line.courseId);
    return !!course && fieldKey(course, line.examBoardId) === key;
  });
};

/** A package name ("IGCSE OL - Year 10 - English (Edexcel)") by field:
 * curriculum with its level, and subject, any grade */
export const fieldNameKey = (name: string) => {
  const parts = name.split(' - ');
  const subject = (parts[2] ?? '').replace(/\s*\(.*\)\s*$/, '').trim();
  return `${(parts[0] ?? '').trim()}|${subject}`.toLowerCase();
};

/** The child's running package in this course's field, if any: such a
 * course can only be renewed (17 Dec 2026) */
export const runningPackageFor = <
  P extends {
    course_name: string;
    running?: boolean;
    tutor_full_after_hold?: boolean;
    exam_board_id?: number | null;
  },
>(
  packages: readonly P[] | undefined,
  courseName: string,
  /** The board picked: another board than the package's is a course of its
   * own (19 Dec 2026); an unknown board on either side still matches */
  boardId?: number,
): P | undefined => {
  const wanted = fieldNameKey(courseName);
  return packages?.find(
    (pkg) =>
      pkg.running !== false &&
      // Used up, and the tutor has no room after a hold: another tutor is open
      !pkg.tutor_full_after_hold &&
      fieldNameKey(pkg.course_name) === wanted &&
      (boardId == null ||
        pkg.exam_board_id == null ||
        pkg.exam_board_id === boardId),
  );
};

const WEEK_MINUTES = 7 * 24 * 60;
const weekMinute = (entry: { wday: number; minute_of_day: number }) =>
  entry.wday * 24 * 60 + entry.minute_of_day;

/** Do two weekly times (Cairo) share a minute of the week? */
export const weeklyOverlap = (a: TutorOpening, b: TutorOpening) => {
  const fromA =
    (((weekMinute(b) - weekMinute(a)) % WEEK_MINUTES) + WEEK_MINUTES) %
    WEEK_MINUTES;
  const fromB =
    (((weekMinute(a) - weekMinute(b)) % WEEK_MINUTES) + WEEK_MINUTES) %
    WEEK_MINUTES;
  return fromA < a.duration_minutes || fromB < b.duration_minutes;
};

/** Why a weekly time can't be picked: the child already has a lesson then
 * (the server says which), or another basket line took it for the same
 * child or with the same tutor */
export type TakenReason =
  | { kind: 'lesson'; what: string }
  | { kind: 'basket'; course: string; child: string };

export const takenReason = (
  opening: TutorOpening,
  context: {
    studentId?: number;
    tutorId?: number;
    basket: BasketLine[];
    editingKey?: string;
  },
): TakenReason | null => {
  if (opening.student_busy)
    return { kind: 'lesson', what: opening.student_busy };
  const line = context.basket.find(
    (item) =>
      item.key !== context.editingKey &&
      (item.studentId === context.studentId ||
        (context.tutorId !== undefined &&
          item.choice.kind === 'tutor' &&
          item.choice.tutorId === context.tutorId)) &&
      (item.times ?? []).some((time) => weeklyOverlap(time, opening)),
  );
  return line
    ? { kind: 'basket', course: line.courseName, child: line.studentName }
    : null;
};

/** What the offers take off the basket's usual prices, in cents */
export const offerSavingCents = (lines: BasketLine[]) =>
  lines.reduce(
    (sum, line) =>
      line.listPrice && line.listPrice > line.price
        ? sum + Math.round((line.listPrice - line.price) * 100)
        : sum,
    0,
  );

/** How many weekly times the payer picks: one per lesson a week */
export const timesRequired = (schedule: WeeklySchedule) =>
  Math.min(
    Math.max(schedule.lessons_per_week ?? 1, 1),
    LESSONS_PER_WEEK.length,
  );

const toCents = (amount: number) => Math.round(amount * 100);

/** The footer's arithmetic, the way the server does it: VAT on the
 * subtotal, to the cent (no family discount since 19 Dec 2026) */
export const basketTotals = (
  lines: BasketLine[],
  vatApplies: boolean,
  vatRatePercent: number,
) => {
  const subtotal = lines.reduce((sum, line) => sum + toCents(line.price), 0);
  const vat = vatApplies ? Math.round((subtotal * vatRatePercent) / 100) : 0;
  return { subtotalCents: subtotal, vatCents: vat, totalCents: subtotal + vat };
};

/** The size tutors are ranked and quoted at before the payer picks one */
export const DEFAULT_HOURS = 8;

/** Grade and subject of a course name ("IGCSE - Year 10 - Mathematics (Edexcel)"),
 * so a level or board variant counts as the same course, as the server does */
export const courseKey = (name: string) => {
  const parts = name.split(' - ');
  const subject = (parts[2] ?? '').replace(/\s*\(.*\)\s*$/, '').trim();
  return `${(parts[1] ?? '').trim()}|${subject}`.toLowerCase();
};

/** The saved draft, with what a deep link (`?child=&course=&board=&tutor=&hours=&lessons=`) asks for.
 * `lessons` (1 to 3 a week) is the trial feedback's recommendation */
export const draftFrom = (
  saved: BuyDraft,
  parent: boolean,
  params: URLSearchParams,
): { draft: BuyDraft; preferredTutorId?: number } => {
  const draft = { ...saved };
  const child = Number(params.get('child'));
  const course = Number(params.get('course'));
  const board = Number(params.get('board'));
  const tutor = Number(params.get('tutor'));
  const hours = Number(params.get('hours'));
  const lessons = Number(params.get('lessons'));
  if (child > 0 && child !== draft.childId) {
    // Another child than the saved draft's: their course is picked afresh
    draft.childId = child;
    draft.courseId = undefined;
    draft.examBoardId = undefined;
    draft.choice = undefined;
    draft.times = undefined;
    draft.step = 'what';
  }
  if (course > 0) {
    draft.courseId = course;
    draft.examBoardId = board > 0 ? board : undefined;
    draft.choice = undefined;
    draft.times = undefined;
    draft.step = tutor > 0 ? 'tutors' : 'when';
    // A link naming the tutor goes straight to them: weekly times kept from
    // an earlier visit would leave them out of the list if they are not
    // free then, so the range starts empty (fine with a named tutor)
    if (tutor > 0) draft.schedule = emptySchedule();
  }
  if (hours > 0) draft.hours = hours;
  if (
    Number.isInteger(lessons) &&
    lessons >= 1 &&
    lessons <= LESSONS_PER_WEEK.length &&
    lessons !== draft.schedule.lessons_per_week
  ) {
    // One weekly time per lesson: times picked for another count are dropped
    draft.schedule = { ...draft.schedule, lessons_per_week: lessons };
    draft.times = undefined;
  }
  if (parent && draft.childId === undefined) draft.step = 'who';
  if (!parent && draft.step === 'who') draft.step = 'what';
  return { draft, preferredTutorId: tutor > 0 ? tutor : undefined };
};
