import type { StudentSummary } from '../../modules/my-students/my-students.utils';

/** A student as the filter lists them */
export interface Person {
  id: number;
  name: string;
  familyId?: number;
  parentName?: string;
}

/** A parent, with the children this tutor teaches */
export interface ParentOption {
  familyId: number;
  name: string;
  children: string[];
}

/** What is picked: a parent narrows the students to their children */
export interface PeoplePick {
  studentId?: number;
  familyId?: number;
}

export const peopleOf = (students: StudentSummary[]): Person[] =>
  students
    .map((s) => ({
      id: s.id,
      name: `${s.firstName} ${s.lastName ?? ''}`.trim(),
      familyId: s.familyId,
      parentName: s.parentName,
    }))
    .sort((a, b) => a.name.localeCompare(b.name));

/** Each parent once, by name; students with no parent account have none */
export const parentsOf = (people: Person[]): ParentOption[] => {
  const byFamily = new Map<number, ParentOption>();
  people.forEach(({ familyId, parentName, name }) => {
    if (!familyId || !parentName) return;
    const parent = byFamily.get(familyId);
    if (parent) parent.children.push(name);
    else
      byFamily.set(familyId, { familyId, name: parentName, children: [name] });
  });
  return [...byFamily.values()].sort((a, b) => a.name.localeCompare(b.name));
};

/** The students the student field offers once a parent is picked */
export const studentsOf = (people: Person[], familyId?: number): Person[] =>
  familyId ? people.filter((p) => p.familyId === familyId) : people;

/** Picking a parent drops a student who isn't their child */
export const pickParent = (
  people: Person[],
  pick: PeoplePick,
  familyId?: number,
): PeoplePick => {
  const child = people.find((p) => p.id === pick.studentId);
  return {
    familyId,
    studentId:
      familyId && child?.familyId !== familyId ? undefined : pick.studentId,
  };
};

const idOf = (value: string | null): number | undefined => {
  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : undefined;
};

/** The pick as the address holds it: ?student=12&parent=3 */
export const readPick = (params: URLSearchParams): PeoplePick => ({
  studentId: idOf(params.get('student')),
  familyId: idOf(params.get('parent')),
});

export const writePick = (
  params: URLSearchParams,
  { studentId, familyId }: PeoplePick,
): URLSearchParams => {
  const next = new URLSearchParams(params);
  if (studentId) next.set('student', String(studentId));
  else next.delete('student');
  if (familyId) next.set('parent', String(familyId));
  else next.delete('parent');
  return next;
};
