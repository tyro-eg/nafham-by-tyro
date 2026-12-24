import { describe, expect, it } from 'vitest';

import en from '../../component/i18next/locales/en/translation.json';
import ar from '../../component/i18next/locales/ar/translation.json';
import { paidHours, rateProblem, type MySalaryLine } from './my-salary.utils';
import { raisePercent } from './rates.utils';
import {
  byStudent,
  matches,
  onOldRate,
  sortStudents,
  splitTotals,
  studentTotals,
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
  on_old_rate: false,
  flags: [],
  ...over,
});
const omar = { student_id: 5, student_name: 'Omar Ali' };

describe('the breakdown by student', () => {
  it('has a line per student, with the lessons at each rate under it', () => {
    const [mariam] = byStudent([
      line({ on_old_rate: true }),
      line({ on_old_rate: true }),
      line({ rate: 250, amount: 250 }),
    ]);
    expect(mariam).toMatchObject({
      name: 'Mariam Fouad',
      courses: ['Physics · Year 10 · IGCSE'],
      sessions: 3,
      amount: 650,
    });
    expect(
      mariam.rates.map((r) => [r.old, r.rate, r.sessions, r.amount]),
    ).toEqual([
      [false, 250, 1, 250],
      [true, 200, 2, 400],
    ]);
  });

  it('keeps a course together, its current rate first, a broken one last', () => {
    const biology = {
      grade_subject_id: 4,
      course: 'IGCSE - Year 10 - Biology',
    };
    const [mariam] = byStudent([
      line({ amount: 900 }),
      line({ rate: 50000, amount: 0, flags: ['rate_looks_wrong'], ...biology }),
      line({ rate: 100, ...biology }),
      line({ rate: 150, ...biology }),
      line({ rate: 250 }),
    ]);
    expect(mariam.rates.map((r) => [r.course.slice(0, 7), r.rate])).toEqual([
      ['Biology', 150],
      ['Biology', 100],
      ['Biology', 50000],
      ['Physics', 250],
      ['Physics', 200],
    ]);
  });

  it('tells two students of the same name apart', () => {
    expect(byStudent([line(), line({ student_id: 10 })])).toHaveLength(2);
  });

  it('keeps a group lesson apart from a private one at the same rate', () => {
    const [mariam] = byStudent([line(), line({ group: true })]);
    expect(mariam.rates.map((r) => r.group)).toEqual([false, true]);
  });

  it('counts free trials in the amount but not in the lessons', () => {
    const [mariam, trialOnly] = byStudent([
      line(),
      line({ session_type: 'trial', amount: 100 }),
      line({ ...omar, session_type: 'trial', amount: 100 }),
    ]);
    expect(mariam).toMatchObject({ sessions: 1, trials: 1, amount: 300 });
    expect(trialOnly).toMatchObject({ sessions: 0, rates: [], amount: 100 });
  });

  it('says when a rate is missing or looks wrong', () => {
    const [mariam] = byStudent([
      line({ rate: null, amount: 0, flags: ['unpriced'] }),
      line({
        rate: 50000,
        amount: 0,
        flags: ['rate_looks_wrong'],
      }),
    ]);
    expect(mariam.rates.map((r) => [r.rate, r.problem])).toEqual([
      [null, 'NO_RATE'],
      [50000, 'WRONG_RATE'],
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
    expect(cents(split.sessionAmount) + cents(split.trialAmount)).toBe(
      90 * 7953,
    );
    expect(byStudent(lines).reduce((sum, s) => sum + cents(s.amount), 0)).toBe(
      90 * 7953,
    );
  });

  it('counts students with any lesson at an old rate', () => {
    const students = byStudent([
      line({ on_old_rate: true }),
      line({ rate: 250 }),
      line(omar),
      line({ student_id: 6, on_old_rate: undefined }),
    ]);
    expect(onOldRate(students)).toBe(1);
  });
});

it('adds up whatever the month looks like', () => {
  // A small repeatable random: the same months on every run
  let seed = 20261224;
  const below = (n: number) => {
    seed = (seed * 48271) % 2147483647;
    return seed % n;
  };
  const cents = (value: number) => Math.round(value * 100);
  for (let month = 0; month < 200; month += 1) {
    const lines = Array.from({ length: below(80) }, () => {
      const minutes = [30, 45, 50, 60, 95][below(5)];
      const rate = [null, 0, 200, 250.5, 333.33, 50000][below(6)];
      const flags =
        rate === 50000 ? ['rate_looks_wrong'] : rate ? [] : ['unpriced'];
      const start = Date.UTC(2026, 11, 1 + below(28), below(24));
      return line({
        start_time: new Date(start).toISOString(),
        end_time: new Date(start + minutes * 60000).toISOString(),
        student_id: below(12),
        student_name: below(9) ? `Student ${below(12)}` : null,
        grade_subject_id: below(4),
        course: below(9) ? `IGCSE - Year ${below(4)} - Physics` : null,
        session_type: below(7) ? 'regular' : 'trial',
        rate,
        flags,
        amount: flags.length
          ? 0
          : Math.round(((rate ?? 0) * minutes) / 0.6) / 100,
        group: !below(5),
        on_old_rate: !below(3),
      });
    });
    const amount = lines.reduce((sum, l) => sum + cents(l.amount), 0);
    const split = splitTotals(lines);
    const students = byStudent(lines);
    const totals = studentTotals(students);
    expect(cents(split.amount)).toBe(amount);
    expect(cents(split.sessionAmount) + cents(split.trialAmount)).toBe(amount);
    expect(cents(totals.amount)).toBe(amount);
    expect(totals.sessions + totals.trials).toBe(lines.length);
    expect(totals.hours).toBeCloseTo(split.hours, 6);
    students.forEach((student) => {
      const { rates } = student;
      expect(rates.reduce((sum, r) => sum + cents(r.amount), 0)).toBe(
        cents(student.sessionAmount),
      );
      expect(rates.reduce((sum, r) => sum + r.sessions, 0)).toBe(
        student.sessions,
      );
      expect(new Set(rates.map((r) => r.key)).size).toBe(rates.length);
      rates.forEach((r) => expect(!r.problem).toBe(r.amount > 0));
    });
  }
});

it('calls a rate of 0 no rate', () => {
  expect(rateProblem({ rate: 0, flags: [] })).toBe('NO_RATE');
  expect(rateProblem({ rate: 200, flags: ['booked_twice'] })).toBeNull();
});

describe('hours', () => {
  it('are not rounded a lesson at a time', () => {
    const fifty = line({ end_time: '2026-12-05T14:50:00+02:00', hours: 0.83 });
    expect(splitTotals([fifty, fifty, fifty]).hours).toBeCloseTo(2.5, 10);
  });

  it('count a late cancellation in full', () => {
    expect(
      paidHours(line({ status: 'cancelled', tutor_paid_fraction: 1 })),
    ).toBe(1);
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
