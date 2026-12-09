import { afterEach, describe, expect, it } from 'vitest';

import type { Assignment } from '../../hooks/useAssignments';
import {
  MAX_ANSWER_FILE_BYTES,
  answerDraftKey,
  checkAnswerFiles,
  courseOptions,
  formatRelative,
  readAnswerDraft,
  saveAnswerDraft,
  statusChip,
} from './homework.utils';

const at = (iso: string) => new Date(iso);

describe('due dates', () => {
  // Wednesday 9 Dec, 18:30; due Tuesday 15 Dec at 18:00 (5 days 23.5 hours)
  const now = at('2026-12-09T18:30:00');
  const due = '2026-12-15T18:00:00';

  it('the chip and the date line count the same days', () => {
    const chip = statusChip(
      { status: 'assigned', due_at: due } as Assignment,
      'student',
      now,
    );
    expect(chip.values?.count).toBe(6);
    expect(formatRelative(due, 'en', now)).toBe('in 6 days');
  });

  it('says tomorrow, yesterday, or the hours on the day', () => {
    expect(formatRelative('2026-12-10T09:00:00', 'en', now)).toBe('tomorrow');
    expect(formatRelative('2026-12-08T09:00:00', 'en', now)).toBe('yesterday');
    expect(formatRelative('2026-12-09T08:00:00', 'en', now)).toMatch(/ago$/);
  });

  it('keeps Latin digits in Arabic', () => {
    expect(formatRelative(due, 'ar', now)).toMatch(/6/);
  });
});

describe('answer files', () => {
  const file = (name: string, size: number) =>
    ({ name, size }) as unknown as File;

  it('leaves out files over 25 MB, empty ones, and any past ten', () => {
    const current = Array.from({ length: 8 }, (_, i) => file(`a${i}`, 10));
    const result = checkAnswerFiles(current, [
      file('big.pdf', MAX_ANSWER_FILE_BYTES + 1),
      file('blank.txt', 0),
      file('one.pdf', 10),
      file('two.pdf', 10),
      file('three.pdf', 10),
    ]);
    expect(result.kept.map((f) => f.name)).toEqual(['one.pdf', 'two.pdf']);
    expect(result.tooBig).toEqual(['big.pdf']);
    expect(result.empty).toEqual(['blank.txt']);
    expect(result.overLimit).toBe(1);
  });
});

describe('answer drafts', () => {
  // A small stand-in for the browser's storage (the tests run outside a browser)
  const store = new Map<string, string>();
  Object.assign(globalThis, {
    window: {
      localStorage: {
        getItem: (k: string) => store.get(k) ?? null,
        setItem: (k: string, v: string) => store.set(k, v),
        removeItem: (k: string) => store.delete(k),
      },
    },
  });
  afterEach(() => store.clear());

  it('keeps an unsent answer per person and homework, and clears it', () => {
    const key = answerDraftKey('HW-1', 7);
    saveAnswerDraft(key, 'half an answer');
    expect(readAnswerDraft(key)).toBe('half an answer');
    expect(readAnswerDraft(answerDraftKey('HW-1', 8))).toBe('');
    saveAnswerDraft(key, '   ');
    expect(readAnswerDraft(key)).toBe('');
  });
});

describe('course filter', () => {
  const pkg = (studentId: number, id: number, name: string) => ({
    student: { id: studentId },
    grade_subject: { id, full_course_name: name },
  });

  it('lists each course once by name, or one student’s', () => {
    const packages = [
      pkg(1, 20, 'IGCSE - Physics'),
      pkg(1, 10, 'IGCSE - Math'),
      pkg(2, 10, 'IGCSE - Math'),
    ];
    expect(courseOptions(packages).map((c) => c.name)).toEqual([
      'IGCSE - Math',
      'IGCSE - Physics',
    ]);
    expect(courseOptions(packages, '2').map((c) => c.id)).toEqual([10]);
  });
});
