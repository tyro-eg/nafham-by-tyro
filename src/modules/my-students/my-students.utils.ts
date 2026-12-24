import type { Package } from '../../assets/types';
import type { WeeklyEntry } from '../../hooks/useFreezes';
import type { SummaryStudent } from '../../hooks/useSessions';
import { courseParts, subjectName } from '../dashboard/dashboard.utils';
import { hoursLeft } from '../../lib/package-hours';

/** A running private package's weekly times, as the tutor sees them */
export interface StudentWeekly {
  packageId: number;
  course: string;
  /** The usual weekly times, UTC entries (none yet: []) */
  times: WeeklyEntry[];
  /** First weekly times the family sent, waiting for the tutor's answer */
  waiting: boolean;
}

/** One course of the student: subject, and the curriculum and grade it is in */
export interface StudentCourse {
  /** The full course name: maths in two curriculums is two courses */
  key: string;
  subject: string;
  /** "IGCSE OL · G10"; empty for a name with no parts */
  level: string;
  /** The day the student is back (YYYY-MM-DD) while this course is paused */
  backOn?: string;
}

/** What the tutor earns per hour with this student on one course */
export interface StudentRate {
  course: string;
  rate: number;
  currency: string;
}

export interface StudentSummary {
  id: number;
  firstName: string;
  lastName: string;
  email?: string;
  avatar?: string;
  /** Their family and parent's name; none for an adult student */
  familyId?: number;
  parentName?: string;
  courses: StudentCourse[];
  hoursRemaining: number;
  hoursPurchased: number;
  completedSessions: number;
  hoursTaught: number;
  /** When the next booked session starts (ISO), if any */
  nextSessionAt?: string;
  /** The last completed session: when, and which course */
  lastSessionAt?: string;
  lastCourse?: string;
  active: boolean;
  /** Each running private package with its weekly times */
  weekly: StudentWeekly[];
  /**
   * The tutor's hourly rate with this student, per course: the newest
   * package's (only on the tutor's own package list)
   */
  rates: StudentRate[];
}

/**
 * A private package with hours left: its weekly times, or none yet and
 * whether the family's first times wait for the tutor. Other packages: null.
 */
export const studentWeekly = (pkg: Package): StudentWeekly | null => {
  if (pkg.package_type !== 'private_session' || hoursLeft(pkg) <= 0) {
    return null;
  }
  return {
    packageId: pkg.id,
    course: subjectName(pkg.grade_subject?.full_course_name) || '',
    times: pkg.usual_times ?? [],
    waiting: pkg.pending_schedule_change?.kind === 'first_times',
  };
};

/**
 * A course named beside its student: "Math" says enough, unless they learn
 * maths in two curriculums; then "Math · IGCSE OL · G10"
 */
const shortName = (student: StudentSummary, key: string): string => {
  const course = student.courses.find((c) => c.key === key);
  if (!course) return subjectName(key);
  const twice =
    student.courses.filter((c) => c.subject === course.subject).length > 1;
  return twice && course.level
    ? `${course.subject} · ${course.level}`
    : course.subject;
};

/** "First Last" */
export const studentName = (s: StudentSummary): string =>
  `${s.firstName} ${s.lastName ?? ''}`.trim();

export const initialsOf = (s: StudentSummary): string =>
  `${s.firstName?.[0] || ''}${s.lastName?.[0] || ''}`.toUpperCase();

const TONES = ['sky', 'mint', 'sun', 'lilac', 'coral'] as const;

/** A student keeps one colour on the list, however it is sorted */
export const toneOf = (id: number) => TONES[id % TONES.length];

/** One parent's children, for the page grouped by parent */
export interface StudentFamily {
  key: string;
  /** Empty for students with no parent account */
  parentName: string;
  students: StudentSummary[];
}

/**
 * The students under their parents, in the order they came; the ones with
 * no parent account last, together.
 */
export const groupByParent = (students: StudentSummary[]): StudentFamily[] => {
  const families = new Map<string, StudentFamily>();
  students.forEach((student) => {
    const known = !!student.familyId && !!student.parentName;
    const key = known ? String(student.familyId) : 'none';
    const family = families.get(key) ?? {
      key,
      parentName: known ? student.parentName! : '',
      students: [],
    };
    family.students.push(student);
    families.set(key, family);
  });
  return [...families.values()].sort(
    (a, b) => Number(a.key === 'none') - Number(b.key === 'none'),
  );
};

/**
 * Builds the tutor's student list from their packages and the server's
 * per-student summary (sessions taught, hours, courses, next session).
 * A student counts as enrolled if they have a package or a session with
 * this tutor; "active" means hours left or an upcoming session.
 */
export const buildStudents = (
  packages: Package[],
  summaryStudents: SummaryStudent[],
): StudentSummary[] => {
  const byId = new Map<number, StudentSummary>();

  const ensure = (
    id: number,
    firstName: string,
    lastName: string,
    email?: string,
    avatar?: string,
  ): StudentSummary => {
    let student = byId.get(id);
    if (!student) {
      student = {
        id,
        firstName,
        lastName,
        email,
        avatar,
        courses: [],
        hoursRemaining: 0,
        hoursPurchased: 0,
        completedSessions: 0,
        hoursTaught: 0,
        active: false,
        weekly: [],
        rates: [],
      };
      byId.set(id, student);
    }
    student.avatar = student.avatar || avatar;
    student.email = student.email || email;
    return student;
  };

  const addCourse = (student: StudentSummary, fullCourseName?: string) => {
    const key = fullCourseName?.trim();
    if (!key) return undefined;
    let course = student.courses.find((c) => c.key === key);
    if (!course) {
      course = { key, ...courseParts(key) };
      student.courses.push(course);
    }
    return course;
  };

  // The newest package per student and course sets the rate shown
  const rateSince = new Map<string, number>();
  const addRate = (student: StudentSummary, pkg: Package) => {
    const rate = Number(pkg.tutor_rate);
    if (pkg.tutor_rate == null || !Number.isFinite(rate) || rate <= 0) return;
    const course = pkg.grade_subject?.full_course_name?.trim() || '';
    const key = `${student.id}|${course}`;
    const since = new Date(pkg.created_at).getTime() || 0;
    if ((rateSince.get(key) ?? -Infinity) > since) return;
    rateSince.set(key, since);
    const entry = {
      course,
      rate,
      currency: pkg.tutor_rate_currency || 'EGP',
    };
    const at = student.rates.findIndex((r) => r.course === course);
    if (at >= 0) student.rates[at] = entry;
    else student.rates.push(entry);
  };

  packages.forEach((pkg) => {
    if (!pkg.student) return;
    const s = ensure(
      pkg.student.id,
      pkg.student.first_name,
      pkg.student.last_name,
      pkg.student.email,
      pkg.student.avatar,
    );
    s.hoursRemaining += hoursLeft(pkg);
    s.hoursPurchased += Number(pkg.original_hours) || 0;
    const course = addCourse(s, pkg.grade_subject?.full_course_name);
    if (course && pkg.freeze?.status === 'active') {
      course.backOn = pkg.freeze.resumes_on;
    }
    const weekly = studentWeekly(pkg);
    if (weekly) {
      s.weekly.push({
        ...weekly,
        course: pkg.grade_subject?.full_course_name?.trim() || '',
      });
    }
    addRate(s, pkg);
  });

  summaryStudents.forEach((row) => {
    const s = ensure(row.id, row.first_name, row.last_name, row.email);
    if (row.family_id) s.familyId = row.family_id;
    if (row.parent_name) s.parentName = row.parent_name;
    row.courses.forEach((name) => addCourse(s, name));
    s.completedSessions = row.completed;
    s.hoursTaught = row.hours;
    if (row.next_session_at) s.nextSessionAt = row.next_session_at;
    if (row.last_session_at) s.lastSessionAt = row.last_session_at;
    if (row.last_course) s.lastCourse = row.last_course;
  });

  byId.forEach((s) => {
    s.active = s.hoursRemaining > 0 || !!s.nextSessionAt;
    s.weekly.forEach((w) => (w.course = shortName(s, w.course)));
    s.rates.forEach((r) => (r.course = shortName(s, r.course)));
  });

  // Active students first, then by soonest session, then by name
  return [...byId.values()].sort((a, b) => {
    if (a.active !== b.active) return a.active ? -1 : 1;
    const aNext = a.nextSessionAt
      ? new Date(a.nextSessionAt).getTime()
      : Infinity;
    const bNext = b.nextSessionAt
      ? new Date(b.nextSessionAt).getTime()
      : Infinity;
    if (aNext !== bNext) return aNext - bNext;
    return `${a.firstName} ${a.lastName}`.localeCompare(
      `${b.firstName} ${b.lastName}`,
    );
  });
};
