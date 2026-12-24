import { useMemo } from 'react';

import { peopleOf } from '../component/people-filter/people';
import { buildStudents } from '../modules/my-students/my-students.utils';
import { useAllPackages } from './usePackages';
import { useSessionSummary } from './useSessions';

/**
 * A tutor's students from their courses and lessons, as every tutor page
 * shows them, and the same people for the student and parent filter.
 */
export function useMyStudents(enabled = true) {
  const summaryQuery = useSessionSummary(enabled);
  const packagesQuery = useAllPackages(enabled);

  const packages = useMemo(
    () => packagesQuery.data?.data ?? [],
    [packagesQuery.data],
  );
  const students = useMemo(
    () => buildStudents(packages, summaryQuery.data?.students ?? []),
    [packages, summaryQuery.data],
  );
  const people = useMemo(() => peopleOf(students), [students]);

  return {
    students,
    people,
    packages,
    summary: summaryQuery.data,
    isLoading: summaryQuery.isLoading || packagesQuery.isLoading,
    isError: summaryQuery.isError || packagesQuery.isError,
  };
}
