import { describe, expect, it } from 'vitest';

import type { Package } from '../../assets/types';
import { coursesTaught, readStatus } from './tutor-sessions.utils';

describe("a tutor's sessions page", () => {
  it('opens on what is coming, also from an older link', () => {
    expect(readStatus(null)).toBe('upcoming');
    expect(readStatus('scheduled')).toBe('upcoming');
    expect(readStatus('open')).toBe('upcoming');
    expect(readStatus('missed')).toBe('missed');
    expect(readStatus('nonsense')).toBe('upcoming');
  });

  it('offers each course once, by name', () => {
    const pkg = (id: number, name: string) =>
      ({ grade_subject: { id, full_course_name: name } }) as Package;
    expect(
      coursesTaught([
        pkg(2, 'IGCSE - Physics'),
        pkg(1, 'ACT '),
        pkg(2, 'IGCSE - Physics'),
      ]),
    ).toEqual([
      { id: 1, name: 'ACT' },
      { id: 2, name: 'IGCSE - Physics' },
    ]);
    expect(coursesTaught([{} as Package])).toEqual([]);
  });
});
