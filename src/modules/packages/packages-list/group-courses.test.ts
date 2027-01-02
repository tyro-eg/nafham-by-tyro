import { describe, expect, it } from 'vitest';
import type { Package } from '../../../assets/types';
import {
  mergeWaiting,
  type WaitingCourse,
} from '../../../hooks/useWaitingCourses';
import { groupCourses, groupHours } from './group-courses';

const pkg = (id: number, child: number, left = 1) =>
  ({
    id,
    student: { id: child, first_name: `P${child}` },
    remaining_hours: left,
  }) as unknown as Package;
const waits = (id: number, child: number, hours = 1, name = 'Math') =>
  ({
    id,
    student_id: child,
    student_first_name: `W${child}`,
    course_name: name,
    hours,
    package_type: 'private',
    paid_at: '2027-01-01T10:00:00Z',
    expected_start_on: null,
  }) as WaitingCourse;
const kids = [
  { id: 1, first_name: 'Omar' },
  { id: 2, first_name: 'Sara' },
  { id: 3, first_name: 'Ali' },
];

describe('the courses by child', () => {
  it("keeps the family's order and colours, without a child with none", () => {
    const groups = groupCourses(kids, [pkg(9, 3), pkg(8, 1)], [waits(7, 3)]);
    expect(groups.map((group) => group.name)).toEqual(['Omar', 'Ali']);
    const all = groupCourses(kids, [], [waits(1, 1), waits(2, 2), waits(3, 3)]);
    expect(groups[1].color).toBe(all[2].color);
  });

  it('shows a paid course before the family has loaded', () => {
    expect(groupCourses([], [], [waits(7, 5)])).toMatchObject([
      { id: 5, name: 'W5', packages: [], waiting: [{ id: 7 }] },
    ]);
  });

  it('adds part-hours without a long tail', () => {
    const [group] = groupCourses(
      kids,
      [pkg(1, 1, 1.1), pkg(2, 1, 2.2)],
      [waits(3, 1, 0.33)],
    );
    expect(groupHours(group)).toBe('3.63');
  });

  it('never loses, repeats or misplaces a course, whatever the family', () => {
    let seed = 7;
    const any = (n: number) => (seed = (seed * 48271) % 2147483647) % n;
    for (let run = 0; run < 2000; run += 1) {
      const family = kids.slice(0, any(4));
      const packages = Array.from({ length: any(8) }, (_, i) =>
        pkg(i, 1 + any(5), any(9) / 4),
      );
      const paid = Array.from({ length: any(8) }, (_, i) =>
        waits(i, 1 + any(5), 1 + any(9), ['Math', 'Math ', 'Art'][any(3)]),
      );
      const waiting = mergeWaiting(paid);
      const groups = groupCourses(family, packages, waiting);
      expect(new Set(groups.map((group) => group.id)).size).toBe(groups.length);
      expect(groups.flatMap((group) => group.packages)).toHaveLength(
        packages.length,
      );
      expect(groups.flatMap((group) => group.waiting)).toHaveLength(
        waiting.length,
      );
      for (const group of groups) {
        expect(group.packages.every((p) => p.student?.id === group.id)).toBe(
          true,
        );
        const own = paid.filter((course) => course.student_id === group.id);
        expect(group.waiting.reduce((sum, c) => sum + c.hours, 0)).toBe(
          own.reduce((sum, c) => sum + c.hours, 0),
        );
        // One card per course, however often it was paid for
        const names = group.waiting.map((c) => c.course_name.trim());
        expect(new Set(names).size).toBe(names.length);
      }
    }
  });
});
