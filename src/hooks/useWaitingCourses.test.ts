import { describe, expect, it } from 'vitest';
import { mergeWaiting, type WaitingCourse } from './useWaitingCourses';

const row = (over: Partial<WaitingCourse>): WaitingCourse => ({
  id: 1,
  student_id: 8,
  student_first_name: 'Ahmed',
  course_name: 'IGCSE - G9 - Math',
  hours: 8,
  package_type: 'private_session',
  paid_at: '2026-12-20T10:00:00Z',
  expected_start_on: null,
  ...over,
});

describe('mergeWaiting', () => {
  it('is one row per course and child', () => {
    const rows = mergeWaiting([
      row({}),
      row({ id: 2, hours: 4, paid_at: '2026-12-25T10:00:00Z' }),
      row({ id: 3, student_id: 9 }),
      row({ id: 4, course_name: 'IGCSE - G9 - Physics' }),
    ]);
    expect(rows.map((r) => [r.id, r.hours])).toEqual([
      [1, 12],
      [3, 8],
      [4, 8],
    ]);
    expect(rows[0].paid_at).toBe('2026-12-25T10:00:00Z');
  });
});
