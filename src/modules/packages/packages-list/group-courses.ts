import type { Package } from '../../../assets/types';
import type { WaitingCourse } from '../../../hooks/useWaitingCourses';
import { childColor } from '../../../lib/family-child';
import { hoursLeft } from '../../../lib/package-hours';
import { formatHours } from '../../dashboard/dashboard.utils';

/** One child's courses on the family's Courses page */
export interface CourseGroup {
  id: number;
  name: string;
  /** The child's colour, the one on the calendar too */
  color: string;
  packages: Package[];
  /** Paid for, with no tutor yet */
  waiting: WaitingCourse[];
}

interface Child {
  id: number;
  first_name: string;
}

/**
 * The courses by child, in the family's order so the colours match the
 * calendar. A child with none is left out; one the family's answer does not
 * name (or has not named yet) comes last.
 */
export const groupCourses = (
  children: Child[],
  packages: Package[],
  waiting: WaitingCourse[],
): CourseGroup[] => {
  const named = new Map<number, string>();
  children.forEach((child) => named.set(child.id, child.first_name));
  const addName = (id: number, name: string) => {
    if (!named.has(id)) named.set(id, name);
  };
  packages.forEach(
    ({ student }) => student && addName(student.id, student.first_name),
  );
  waiting.forEach((course) =>
    addName(course.student_id, course.student_first_name),
  );

  return [...named]
    .map(([id, name], index) => ({
      id,
      name,
      color: childColor(Math.min(index, children.length)),
      packages: packages.filter((pkg) => pkg.student?.id === id),
      waiting: waiting.filter((course) => course.student_id === id),
    }))
    .filter((group) => group.packages.length + group.waiting.length > 0);
};

/** Hours the child still has, those waiting for a tutor included */
export const groupHours = ({ packages, waiting }: CourseGroup) =>
  formatHours(
    packages.reduce((sum, pkg) => sum + hoursLeft(pkg), 0) +
      waiting.reduce((sum, course) => sum + Number(course.hours), 0),
  );
