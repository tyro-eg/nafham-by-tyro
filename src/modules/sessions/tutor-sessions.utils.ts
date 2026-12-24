import type { Package } from '../../assets/types';

/** The tabs, from what is coming to what is done */
export const TUTOR_STATUSES = [
  'upcoming',
  'completed',
  'missed',
  'cancelled',
  'all',
] as const;
export type TutorStatus = (typeof TUTOR_STATUSES)[number];

/** Addresses from before the tabs said "scheduled" or "open" */
export const readStatus = (value: string | null): TutorStatus =>
  TUTOR_STATUSES.find((status) => status === value) ?? 'upcoming';

/** The courses a tutor teaches, each once, by name */
export const coursesTaught = (
  packages: Package[],
): { id: number; name: string }[] => {
  const byId = new Map<number, string>();
  packages.forEach(({ grade_subject: course }) => {
    if (course?.id) byId.set(course.id, course.full_course_name?.trim() ?? '');
  });
  return Array.from(byId, ([id, name]) => ({ id, name })).sort((a, b) =>
    a.name.localeCompare(b.name),
  );
};
