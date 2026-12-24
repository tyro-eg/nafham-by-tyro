import { describe, expect, it } from 'vitest';

import {
  parentsOf,
  Person,
  pickParent,
  readPick,
  studentsOf,
  writePick,
} from './people';

const people: Person[] = [
  { id: 1, name: 'Ali Fathy', familyId: 7, parentName: 'Hazem Fathy' },
  { id: 2, name: 'Nada Gamal', familyId: 3, parentName: 'Aya Gamal' },
  { id: 3, name: 'Omar Adult' },
  { id: 4, name: 'Sara Fathy', familyId: 7, parentName: 'Hazem Fathy' },
];

describe('the student and parent filter', () => {
  it('lists each parent once, with their children', () => {
    expect(parentsOf(people)).toEqual([
      { familyId: 3, name: 'Aya Gamal', children: ['Nada Gamal'] },
      {
        familyId: 7,
        name: 'Hazem Fathy',
        children: ['Ali Fathy', 'Sara Fathy'],
      },
    ]);
  });

  it('a parent narrows the students to their children', () => {
    expect(studentsOf(people, 7).map((p) => p.id)).toEqual([1, 4]);
    expect(studentsOf(people)).toHaveLength(4);
  });

  it("picking a parent keeps their child and drops someone else's", () => {
    expect(pickParent(people, { studentId: 1 }, 7)).toEqual({
      studentId: 1,
      familyId: 7,
    });
    expect(pickParent(people, { studentId: 2 }, 7).studentId).toBeUndefined();
    expect(pickParent(people, { studentId: 3 }, 7).studentId).toBeUndefined();
    // Clearing the parent leaves the student picked
    expect(pickParent(people, { studentId: 1, familyId: 7 })).toEqual({
      studentId: 1,
      familyId: undefined,
    });
  });

  it('lives in the address, beside what is already there', () => {
    const params = writePick(new URLSearchParams('status=completed'), {
      studentId: 4,
      familyId: 7,
    });
    expect(params.toString()).toBe('status=completed&student=4&parent=7');
    expect(readPick(params)).toEqual({ studentId: 4, familyId: 7 });
    expect(writePick(params, {}).toString()).toBe('status=completed');
  });

  it('ignores an address that makes no sense', () => {
    const pick = readPick(new URLSearchParams('student=abc&parent=-2'));
    expect(pick).toEqual({ studentId: undefined, familyId: undefined });
  });
});
