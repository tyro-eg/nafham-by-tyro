import { useQuery } from '@tanstack/react-query';
import { get } from '../assets/utils/api';
import { ALL_CHILDREN } from '../lib/family-child';
import { queryKeys } from '../lib/queryKeys';

/** A paid course that has no tutor yet, and so is not a package yet */
export interface WaitingCourse {
  id: number;
  student_id: number;
  student_first_name: string;
  course_name: string;
  hours: number;
  package_type: string;
  paid_at: string;
  /** A day ("2027-02-01") when the course is to start later */
  expected_start_on: string | null;
}

/** Every child's at once (hence the header), so each page filters the one list */
export function useWaitingCourses(enabled = true) {
  return useQuery({
    queryKey: queryKeys.packages.waiting(),
    queryFn: async () =>
      (
        await get('/packages/waiting', {
          config: { headers: { 'X-Child-Id': ALL_CHILDREN } },
        })
      ).data.data as WaitingCourse[],
    enabled,
    staleTime: 60 * 1000,
  });
}
