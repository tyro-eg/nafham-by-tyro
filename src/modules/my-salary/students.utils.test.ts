import { describe, expect, it } from 'vitest';

import en from '../../component/i18next/locales/en/translation.json';
import ar from '../../component/i18next/locales/ar/translation.json';
import type { MySalaryLine } from './my-salary.utils';
import { raisePercent } from './rates.utils';
import {
  byStudent,
  matches,
  paidHours,
  sortStudents,
  splitTotals,
  tierCounts,
  whatFor,
} from './students.utils';

let id = 0;
const line = (over: Partial<MySalaryLine> = {}): MySalaryLine => ({
  session_id: (id += 1),
  start_time: '2026-12-05T14:00:00+02:00',
  end_time: '2026-12-05T15:00:00+02:00',
  student_id: 9,
  student_name: 'Mariam Fouad',
  grade_subject_id: 3,
  course: 'IGCSE - Year 10 - Physics',
  session_type: 'regular',
  status: 'completed',
  hours: 1,
  rate: 200,
  amount: 200,
  paid: true,
  group: false,
  rate_tier: 'old',
  flags: [],
  ...over,
});
const omar = { student_id: 5, student_name: 'Omar Ali' };

describe('the breakdown by student', () => {
  it('has a line per student, with the lessons at each rate under it', () => {
    const [mariam] = byStudent([
      line(),
      line(),
      line({ rate: 250, amount: 250, rate_tier: 'new' }),
    ]);
    expect(mariam).toMatchObject({
      name: 'Mariam Fouad',
      courses: ['Physics · Year 10 · IGCSE'],
      sessions: 3,
      amount: 650,
    });
    expect(
      mariam.rates.map((r) => [r.tier, r.rate, r.sessions, r.amount]),
    ).toEqual([
      ['old', 200, 2, 400],
      ['new', 250, 1, 250],
    ]);
  });

  it('tells two students of the same name apart', () => {
    expect(byStudent([line(), line({ student_id: 10 })])).toHaveLength(2);
  });

  it('keeps a group lesson apart from a private one at the same rate', () => {
    const [mariam] = byStudent([
      line({ rate_tier: null }),
      line({ rate_tier: null, group: true }),
    ]);
    expect(mariam.rates.map((r) => r.group)).toEqual([false, true]);
  });

  it('counts free trials in the amount but not in the lessons', () => {
    const [mariam, trialOnly] = byStudent([
      line(),
      line({ session_type: 'trial', rate_tier: null, amount: 100 }),
      line({ ...omar, session_type: 'trial', rate_tier: null, amount: 100 }),
    ]);
    expect(mariam).toMatchObject({ sessions: 1, trials: 1, amount: 300 });
    expect(trialOnly).toMatchObject({ sessions: 0, rates: [], amount: 100 });
  });

  it('says when a rate is missing or looks wrong', () => {
    const [mariam] = byStudent([
      line({ rate: null, amount: 0, rate_tier: null, flags: ['unpriced'] }),
      line({
        rate: 50000,
        amount: 0,
        rate_tier: null,
        flags: ['rate_looks_wrong'],
      }),
    ]);
    expect(mariam.rates.map((r) => [r.rate, r.looksWrong])).toEqual([
      [null, false],
      [50000, true],
    ]);
  });

  it('adds up to the month, to the piastre', () => {
    const lines = Array.from({ length: 90 }, (_, i) =>
      line({
        student_id: i % 7,
        session_type: i % 9 ? 'regular' : 'trial',
        amount: 79.53,
      }),
    );
    const split = splitTotals(lines);
    const cents = (value: number) => Math.round(value * 100);
    expect(cents(split.amount) + cents(split.trialAmount)).toBe(90 * 7953);
    expect(byStudent(lines).reduce((sum, s) => sum + cents(s.amount), 0)).toBe(
      90 * 7953,
    );
  });

  it('counts students on each rate, one on both in each', () => {
    const students = byStudent([
      line(),
      line({ rate: 250, rate_tier: 'new' }),
      line({ ...omar, rate_tier: 'new' }),
      line({ student_id: 6, rate_tier: null }),
    ]);
    expect(tierCounts(students)).toEqual({ old: 1, new: 2 });
  });
});

describe('hours', () => {
  it('are not rounded a lesson at a time', () => {
    const fifty = line({ end_time: '2026-12-05T14:50:00+02:00', hours: 0.83 });
    expect(splitTotals([fifty, fifty, fifty]).hours).toBeCloseTo(2.5, 10);
  });

  it('count only the paid share of a late cancellation', () => {
    expect(
      paidHours(line({ status: 'cancelled', tutor_paid_fraction: 0.5 })),
    ).toBe(0.5);
  });
});

describe('finding and sorting', () => {
  const students = byStudent([
    line({ ...omar, rate: 300, amount: 300 }),
    line(),
    line(),
  ]);
  const names = (list: typeof students) => list.map((s) => s.name);

  it('sorts either way', () => {
    expect(names(sortStudents(students, 'amount', true))[0]).toBe(
      'Mariam Fouad',
    );
    expect(names(sortStudents(students, 'rate', true))[0]).toBe('Omar Ali');
    expect(names(sortStudents(students, 'name', true))[0]).toBe('Omar Ali');
    expect(names(students)[0]).toBe('Omar Ali'); // the list itself is untouched
  });

  it('finds by any part of a name or course', () => {
    expect(matches(' omar', 'Omar Ali', null)).toBe(true);
    expect(matches('physics', 'Omar Ali', 'IGCSE - Physics')).toBe(true);
    expect(matches('zed', 'Omar Ali', undefined)).toBe(false);
    expect(matches(' ', null, undefined)).toBe(true);
  });
});

it('writes a course with its subject first', () => {
  expect(whatFor('IGCSE - Year 10 - Physics')).toBe(
    'Physics · Year 10 · IGCSE',
  );
  expect(whatFor(null)).toBe('');
});

it('works out a raise', () => {
  expect(raisePercent(200, 250)).toBe(25);
  expect(raisePercent(225, 300)).toBe(33.3);
});

it('has the same wording in both languages, plural forms aside', () => {
  const keys = (value: unknown, path = ''): string[] =>
    typeof value === 'object' && value
      ? Object.entries(value).flatMap(([k, v]) => keys(v, `${path}.${k}`))
      : [path.replace(/_(zero|one|two|few|many|other)$/, '')];
  const all = (texts: object) => [...new Set(keys(texts))].sort();
  expect(all(ar.MY_SALARY)).toEqual(all(en.MY_SALARY));
});
