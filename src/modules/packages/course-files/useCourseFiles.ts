import { useMemo } from 'react';

import {
  useMaterialPages,
  type MaterialContact,
} from '../../../hooks/useMaterials';
import { useAssignments } from '../../../hooks/useAssignments';
import { childHeaders } from '../../../hooks/useFreezes';
import { useAppSelector } from '../../../redux/store';
import { selectCurrentUser } from '../../../redux/user/user.selectors';
import type { Package } from '../../../assets/types';
import { ofCourse } from '../../materials/materials.utils';

/** Enough for one course; the Homework page has them all */
export const COURSE_HOMEWORK_PAGE_SIZE = 50;

/**
 * One course card's shared files and homework. A parent reads and uploads
 * as the card's child (X-Child-Id), whichever child is picked on the page.
 */
export function useCourseFiles(packageData: Package, isTutor: boolean) {
  const currentUser = useAppSelector(selectCurrentUser);
  const { tutor, student, grade_subject: course } = packageData;
  const courseId = course.id;
  const headers = childHeaders(currentUser?.type, student.id);
  const person = isTutor ? student : tutor;
  const personName =
    `${person.first_name ?? ''} ${person.last_name ?? ''}`.trim();
  const courseName = course.full_course_name?.trim() ?? '';

  const materialsQuery = useMaterialPages(
    { tutor_id: tutor.id, student_id: student.id, course_id: courseId },
    headers,
  );
  // The server filters by course; filtering again keeps a backend without
  // course_id (which ignores it) from showing other courses' files
  const materials = useMemo(
    () => materialsQuery.materials.filter((m) => ofCourse(m, courseId)),
    [materialsQuery.materials, courseId],
  );

  const homeworkQuery = useAssignments(
    { student_id: student.id, grade_subject_id: courseId },
    { pageSize: COURSE_HOMEWORK_PAGE_SIZE, headers },
  );

  // The upload form picks a person and a course: here both are this card's
  const contacts: MaterialContact[] = useMemo(
    () => [
      {
        id: person.id,
        name: personName,
        avatar: null,
        courses: [{ id: courseId, full_course_name: courseName }],
      },
    ],
    [person.id, personName, courseId, courseName],
  );

  return {
    headers,
    person,
    personName,
    courseId,
    courseName,
    contacts,
    materialsQuery,
    materials,
    homeworkQuery,
  };
}

export type CourseFiles = ReturnType<typeof useCourseFiles>;
