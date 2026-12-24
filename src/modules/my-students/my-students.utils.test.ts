import { describe, expect, it } from 'vitest';
import type { Package } from '../../assets/types';
import type { SessionSummary } from '../../hooks/useSessions';
import {
  buildStudents,
  groupByParent,
  studentWeekly,
} from './my-students.utils';
import {
  studentInsights,
  subjectBreakdown,
  weeklyHours,
} from '../dashboard/dashboard.utils';

const summary: SessionSummary = {
  totals: {
    completed: 361,
    missed: 4,
    cancelled: 19,
    hours_completed: 431.5,
    hours_this_month: 140,
  },
  weeks: [
    { start: '2026-11-09', hours: 25.5 },
    { start: '2026-11-16', hours: 10.5 },
  ],
  subjects: [
    { course: 'IGCSE OL - G10 - Math', hours: 94 },
    { course: 'IB - DP2 - Physics', hours: 31 },
    { course: 'IGCSE AL - G11 - Math', hours: 20 },
  ],
  students: [
    {
      id: 7,
      first_name: 'Teya',
      last_name: 'N',
      courses: ['IB - DP2 - Physics'],
      completed: 31,
      hours: 31,
      next_session_at: '2026-11-20T06:00:00Z',
      last_session_at: '2026-11-11T08:00:00Z',
      last_course: 'IB - DP2 - Physics',
    },
    {
      id: 8,
      first_name: 'Ali',
      last_name: 'B',
      courses: [],
      completed: 2,
      hours: 1.5,
      next_session_at: null,
      last_session_at: null,
      last_course: null,
    },
  ],
};

describe('totals from the server summary', () => {
  it('reads the totals as the server added them up', () => {
    const insights = studentInsights(summary, []);
    expect(insights.completed).toBe(361);
    expect(insights.hoursThisMonth).toBe(140);
    expect(insights.attendanceRate).toBeCloseTo(361 / 365);
  });

  it('weeks start at local midnight on the Monday the server gives', () => {
    const [first] = weeklyHours(summary);
    expect([
      first.start.getFullYear(),
      first.start.getMonth(),
      first.start.getDate(),
      first.start.getHours(),
    ]).toEqual([2026, 10, 9, 0]);
  });

  it('subjects with the same name join into one row', () => {
    expect(subjectBreakdown(summary).map((s) => [s.name, s.hours])).toEqual([
      ['Math', 114],
      ['Physics', 31],
    ]);
  });

  it('students: next and last session, and active with a session to come or hours left', () => {
    const pkg = {
      student: { id: 8, first_name: 'Ali', last_name: 'B' },
      original_hours: 10,
      remaining_hours: 0,
    } as unknown as Package;
    const students = buildStudents([pkg], summary.students || []);
    expect(
      students.map((s) => [s.id, s.active, s.nextSessionAt, s.lastCourse]),
    ).toEqual([
      [7, true, '2026-11-20T06:00:00Z', 'IB - DP2 - Physics'],
      [8, false, undefined, undefined],
    ]);
    expect(students[0].courses).toEqual([
      { key: 'IB - DP2 - Physics', subject: 'Physics', level: 'IB · DP2' },
    ]);
  });

  it('weekly times: each running private package, with its times or none yet', () => {
    const base = {
      id: 3,
      package_type: 'private_session',
      student: { id: 8, first_name: 'Ali', last_name: 'B' },
      grade_subject: { full_course_name: 'IGCSE OL - G10 - Math' },
      original_hours: 10,
      remaining_hours: 4,
    };
    const times = [{ wday: 0, minute_of_day: 960, duration_minutes: 60 }];
    const withTimes = { ...base, usual_times: times } as unknown as Package;
    const waiting = {
      ...base,
      id: 4,
      usual_times: [],
      pending_schedule_change: { kind: 'first_times' },
    } as unknown as Package;
    const done = { ...base, id: 5, remaining_hours: 0 } as unknown as Package;
    const trial = {
      ...base,
      id: 6,
      package_type: 'trial_session',
    } as unknown as Package;

    expect(studentWeekly(withTimes)).toEqual({
      packageId: 3,
      course: 'Math',
      times,
      waiting: false,
    });
    expect(studentWeekly(waiting)).toEqual({
      packageId: 4,
      course: 'Math',
      times: [],
      waiting: true,
    });
    expect(studentWeekly(done)).toBeNull();
    expect(studentWeekly(trial)).toBeNull();
    const [student] = buildStudents([withTimes, waiting, done, trial], []);
    expect(student.weekly.map((w) => w.packageId)).toEqual([3, 4]);
  });

  it("hourly rate: the tutor's rate with the student per course, from the newest package", () => {
    const pkg = (
      id: number,
      course: string,
      rate: number | undefined,
      createdAt: string,
    ) =>
      ({
        id,
        package_type: 'private_session',
        student: { id: 8, first_name: 'Ali', last_name: 'B' },
        grade_subject: { full_course_name: `IGCSE OL - G10 - ${course}` },
        original_hours: 10,
        remaining_hours: 4,
        tutor_rate: rate,
        tutor_rate_currency: 'EGP',
        created_at: createdAt,
      }) as unknown as Package;

    const [student] = buildStudents(
      [
        pkg(1, 'Math', 150, '2026-12-01T10:00:00Z'),
        pkg(2, 'Math', 120, '2026-10-01T10:00:00Z'),
        pkg(3, 'Physics', 100, '2026-11-01T10:00:00Z'),
        pkg(4, 'Chemistry', undefined, '2026-11-01T10:00:00Z'),
      ],
      [],
    );
    expect(student.rates).toEqual([
      { course: 'Math', rate: 150, currency: 'EGP' },
      { course: 'Physics', rate: 100, currency: 'EGP' },
    ]);
  });

  it('one row per course: the same subject in two curriculums stays two, a paused one says until when', () => {
    const pkg = (id: number, name: string, more: object = {}) =>
      ({
        id,
        package_type: 'private_session',
        student: { id: 8, first_name: 'Ali', last_name: 'B' },
        grade_subject: { full_course_name: name },
        original_hours: 10,
        remaining_hours: 4,
        usual_times: [],
        tutor_rate: 100 + id,
        created_at: '2026-12-01T10:00:00Z',
        ...more,
      }) as unknown as Package;
    const freeze = { status: 'active', resumes_on: '2027-01-05' };

    const [student] = buildStudents(
      [
        pkg(1, 'IGCSE OL - G10 - Math', { freeze }),
        pkg(2, 'IGCSE OL - G10 - Math'),
        pkg(3, 'American - G9 - Math', {
          freeze: { ...freeze, status: 'scheduled' },
        }),
        pkg(4, 'IGCSE OL - G10 - Physics'),
      ],
      [],
    );
    expect(student.courses.map((c) => [c.subject, c.level, c.backOn])).toEqual([
      ['Math', 'IGCSE OL · G10', '2027-01-05'],
      ['Math', 'American · G9', undefined],
      ['Physics', 'IGCSE OL · G10', undefined],
    ]);
    // The rates and weekly times name the curriculum only where it is needed
    expect(student.rates.map((r) => [r.course, r.rate])).toEqual([
      ['Math · IGCSE OL · G10', 102],
      ['Math · American · G9', 103],
      ['Physics', 104],
    ]);
    expect(student.weekly.map((w) => w.course)).toEqual([
      'Math · IGCSE OL · G10',
      'Math · IGCSE OL · G10',
      'Math · American · G9',
      'Physics',
    ]);
  });

  it('grouped by parent: brothers and sisters together, no parent last', () => {
    const row = (id: number, over = {}) => ({
      id,
      first_name: `S${id}`,
      last_name: '',
      courses: [],
      completed: 0,
      hours: 0,
      next_session_at: null,
      last_session_at: null,
      last_course: null,
      ...over,
    });
    const students = buildStudents(
      [],
      [
        row(1),
        row(2, { family_id: 7, parent_name: 'Hazem' }),
        row(3, { family_id: 8, parent_name: 'Aya' }),
        row(4, { family_id: 7, parent_name: 'Hazem' }),
        // A family whose parent has no account yet
        row(5, { family_id: 9, parent_name: null }),
      ],
    );
    expect(
      groupByParent(students).map((f) => [
        f.parentName,
        f.students.map((s) => s.id),
      ]),
    ).toEqual([
      ['Hazem', [2, 4]],
      ['Aya', [3]],
      ['', [1, 5]],
    ]);
  });
});
