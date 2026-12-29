import { describe, expect, it } from 'vitest';

import en from '../../component/i18next/locales/en/translation.json';
import ar from '../../component/i18next/locales/ar/translation.json';
import {
  EMPTY_REPORT,
  lateCancelChip,
  lateCancelNotice,
  monthKey,
  parseSalaryDate,
  paySummary,
  salaryMoney,
  sessionKindChip,
  splitCourse,
  toSalaryReport,
  type MySalaryLine,
  type MySalaryResponse,
} from './my-salary.utils';

const line = (overrides: Partial<MySalaryLine>): MySalaryLine => ({
  session_id: 1,
  start_time: '2026-10-05T14:00:00.000+03:00',
  end_time: '2026-10-05T15:00:00.000+03:00',
  student_id: 9,
  student_name: 'Mariam Fouad',
  grade_subject_id: 3,
  course: 'IGCSE - Year 10 - Mathematics',
  session_type: 'regular',
  status: 'completed',
  hours: 1,
  rate: 200,
  amount: 200,
  paid: true,
  flags: [],
  ...overrides,
});

const response = (lines: MySalaryLine[]): MySalaryResponse => ({
  month: '2026-10',
  totals: {
    sessions: 2,
    completed: 1,
    missed: 1,
    trials: 0,
    hours: 1.5,
    amount: 300,
    unpriced: 0,
  },
  lines,
  upcoming: { sessions: 2, amount: 400 },
});

describe('monthKey', () => {
  it('counts months back from now, across a year', () => {
    const now = new Date(2026, 0, 31);
    expect(monthKey(now, 0)).toBe('2026-01');
    expect(monthKey(now, -1)).toBe('2025-12');
    expect(monthKey(now, -13)).toBe('2024-12');
  });
});

describe('splitCourse', () => {
  it('splits curriculum, stage and subject', () => {
    expect(splitCourse('IGCSE A Level - Year 12 - Physics (Edexcel)')).toEqual({
      curriculum: 'IGCSE A Level',
      stage: 'Year 12',
      subject: 'Physics (Edexcel)',
    });
    expect(splitCourse(null)).toEqual({
      curriculum: '',
      stage: '',
      subject: '',
    });
  });
});

describe('toSalaryReport', () => {
  it('is empty while loading', () => {
    expect(toSalaryReport(undefined)).toBe(EMPTY_REPORT);
  });

  it('keeps only paid sessions, newest first, and takes the totals from the backend', () => {
    const report = toSalaryReport(
      response([
        line({ session_id: 1, start_time: '2026-10-05T14:00:00.000+03:00' }),
        line({
          session_id: 2,
          start_time: '2026-10-09T14:00:00.000+03:00',
          status: 'missed',
          hours: 0.5,
          amount: 100,
        }),
        line({
          session_id: 3,
          status: 'missed',
          paid: false,
          amount: 0,
          flags: ['unconfirmed_missed'],
        }),
        line({
          session_id: 4,
          status: 'open',
          paid: false,
          amount: 0,
          flags: ['unclosed'],
        }),
      ]),
    );

    expect(report.lines.map((l) => l.session_id)).toEqual([2, 1]);
    expect([report.sessions, report.hours, report.amount]).toEqual([
      2, 1.5, 300,
    ]);
    expect([report.upcomingSessions, report.upcomingAmount]).toEqual([2, 400]);
  });

  it('averages only over hours that have a rate', () => {
    const report = toSalaryReport(
      response([
        line({ hours: 1, amount: 200 }),
        line({ session_id: 2, hours: 2, rate: null, amount: 0 }),
      ]),
    );
    expect(report.pricedHours).toBe(1);
  });

  it('leaves trials, paid once, out of the average per hour', () => {
    const report = toSalaryReport(
      response([
        line({ hours: 1, amount: 200 }),
        line({
          session_id: 2,
          session_type: 'trial',
          per_trial: true,
          rate: 50,
          amount: 50,
        }),
      ]),
    );
    expect([report.pricedHours, report.pricedAmount]).toEqual([1, 200]);
  });
});

describe('sessions left out of the total', () => {
  const withTotals = (
    totals: Partial<MySalaryResponse['totals']>,
  ): MySalaryResponse => {
    const data = response([line({})]);
    return { ...data, totals: { ...data.totals, ...totals } };
  };

  it('keeps a rate that looks wrong apart from no rate yet', () => {
    const report = toSalaryReport(
      withTotals({ unpriced: 2, rate_looks_wrong: 3 }),
    );
    expect(report.unpricedSessions).toBe(2);
    expect(report.rateLooksWrongSessions).toBe(3);
  });

  it('says nothing about no rate when only the rate looks wrong', () => {
    const report = toSalaryReport(
      withTotals({ unpriced: 0, rate_looks_wrong: 1 }),
    );
    expect(report.unpricedSessions).toBe(0);
    expect(report.rateLooksWrongSessions).toBe(1);
  });

  it('copes with a backend that does not count wrong rates', () => {
    expect(toSalaryReport(withTotals({ unpriced: 1 }))).toMatchObject({
      unpricedSessions: 1,
      rateLooksWrongSessions: 0,
    });
    expect(EMPTY_REPORT.rateLooksWrongSessions).toBe(0);
  });
});

describe('the late-cancel chip', () => {
  const cancelled = (overrides: Partial<MySalaryLine>) =>
    line({ status: 'cancelled', tutor_paid_fraction: 1, ...overrides });

  it('names the hours of notice when they are known', () => {
    expect(lateCancelChip(cancelled({ cancel_notice_hours: 3.5 }))).toEqual({
      key: 'MY_SALARY.LATE_CANCEL_FULL',
      hours: 3.5,
    });
    expect(
      lateCancelChip(
        cancelled({ tutor_paid_fraction: 1, cancel_notice_hours: 0.5 }),
      ),
    ).toEqual({ key: 'MY_SALARY.LATE_CANCEL_FULL', hours: 0.5 });
  });

  it('never says "0 h before" when the cancel time is not on record', () => {
    for (const missing of [null, undefined]) {
      expect(
        lateCancelChip(cancelled({ cancel_notice_hours: missing })),
      ).toEqual({ key: 'MY_SALARY.LATE_CANCEL_FULL_PLAIN', hours: null });
    }
  });

  it('never prints a negative number for a cancel after the start', () => {
    expect(
      lateCancelChip(
        cancelled({ tutor_paid_fraction: 1, cancel_notice_hours: -1.5 }),
      ),
    ).toEqual({ key: 'MY_SALARY.LATE_CANCEL_FULL_PLAIN', hours: null });
    expect(lateCancelNotice(-0.1)).toBeNull();
    expect(lateCancelNotice(0)).toBeNull();
    expect(lateCancelNotice(Number.NaN)).toBeNull();
    expect(lateCancelNotice(0.1)).toBe(0.1);
  });

  it('is only for sessions paid although cancelled', () => {
    expect(lateCancelChip(line({ status: 'completed' }))).toBeNull();
    expect(lateCancelChip(line({ status: 'missed' }))).toBeNull();
    expect(
      lateCancelChip(
        cancelled({ tutor_paid_fraction: 0, cancel_notice_hours: 30 }),
      ),
    ).toBeNull();
    expect(
      lateCancelChip(
        line({ status: 'cancelled', tutor_paid_fraction: undefined }),
      ),
    ).toBeNull();
  });

  it('has every sentence in both languages; the plain ones name no hours', () => {
    for (const key of ['LATE_CANCEL_FULL', 'LATE_CANCEL_FULL_PLAIN'] as const) {
      for (const texts of [en.MY_SALARY, ar.MY_SALARY]) {
        expect(texts[key]).toBeTruthy();
        expect(texts[key].includes('{{hours}}')).toBe(!key.endsWith('_PLAIN'));
      }
    }
  });
});

describe('the session-kind chip', () => {
  it('names a free trial the student missed as both', () => {
    expect(
      sessionKindChip(line({ session_type: 'trial', status: 'missed' })),
    ).toBe('MY_SALARY.TRIAL_STUDENT_MISSED');
    expect(sessionKindChip(line({ status: 'missed' }))).toBe(
      'MY_SALARY.STUDENT_MISSED',
    );
  });

  it('labels completed and late-cancelled free trials', () => {
    expect(
      sessionKindChip(line({ session_type: 'trial', status: 'completed' })),
    ).toBe('MY_SALARY.FREE_TRIAL');
    expect(
      sessionKindChip(line({ session_type: 'trial', status: 'cancelled' })),
    ).toBe('MY_SALARY.FREE_TRIAL');
  });

  it('says nothing for a completed or late-cancelled regular session', () => {
    expect(sessionKindChip(line({ status: 'completed' }))).toBeNull();
    expect(sessionKindChip(line({ status: 'cancelled' }))).toBeNull();
  });

  it('has every label in both languages', () => {
    for (const key of [
      'FREE_TRIAL',
      'TRIAL_STUDENT_MISSED',
      'STUDENT_MISSED',
    ] as const) {
      for (const texts of [en.MY_SALARY, ar.MY_SALARY]) {
        expect(texts[key]).toBeTruthy();
      }
    }
  });
});

describe('deductions and payment', () => {
  it('takes the deductions, what is left and the payment from the backend', () => {
    const data: MySalaryResponse = {
      ...response([line({})]),
      pay: {
        deducted: 40,
        to_pay: 110,
        deductions: [
          {
            id: 7,
            amount: 40,
            note: 'Late to two lessons',
            created_at: '2026-03-28T10:00:00Z',
          },
        ],
        paid: { amount: 110, paid_on: '2026-04-10' },
      },
    };
    expect(toSalaryReport(data)).toMatchObject({
      deducted: 40,
      toPay: 110,
      deductions: [
        {
          id: 7,
          amount: 40,
          note: 'Late to two lessons',
          createdAt: '2026-03-28T10:00:00Z',
        },
      ],
      paid: { amount: 110, paidOn: '2026-04-10' },
    });
  });

  it('shows nothing extra for a backend without the Pay page', () => {
    expect(toSalaryReport(response([line({})]))).toMatchObject({
      deducted: 0,
      toPay: null,
      deductions: [],
      paid: null,
    });
  });
});

describe('the pay summary', () => {
  const pay = (
    amount: number,
    deducted: number,
    paid: number | null = null,
  ) => ({
    amount,
    deducted,
    toPay: Math.max(amount - deducted, 0),
    paid: paid === null ? null : { amount: paid, paidOn: '2026-11-05' },
  });
  const keys = (lines: ReturnType<typeof paySummary>) =>
    lines.map((l) => l.key.replace('MY_SALARY.PAY.', ''));

  it('says nothing for a backend without the Pay page', () => {
    expect(
      paySummary({ amount: 100, deducted: 0, toPay: null, paid: null }, false),
    ).toEqual([]);
  });

  it('says nothing with no deductions and no payment off the total', () => {
    expect(paySummary(pay(100, 0), false)).toEqual([]);
    expect(paySummary(pay(100, 0), true)).toEqual([]);
    expect(paySummary(pay(100, 0, 100), false)).toEqual([]);
  });

  it('says what is to be paid for a past month not paid yet', () => {
    expect(paySummary(pay(1000, 40), false)).toEqual([
      {
        key: 'MY_SALARY.PAY.SUMMARY',
        values: { earned: 1000, deducted: 40, toPay: 960 },
      },
    ]);
  });

  it('says "so far" for the month still running', () => {
    expect(keys(paySummary(pay(1000, 40), true))).toEqual(['SUMMARY_SO_FAR']);
  });

  it('says what a paid month came to, not what is to be paid', () => {
    expect(keys(paySummary(pay(1000, 40, 960), false))).toEqual([
      'SUMMARY_PAID',
    ]);
    expect(keys(paySummary(pay(1000, 40, 960), true))).toEqual([
      'SUMMARY_PAID',
    ]);
  });

  it('says how far the payment was from what the month came to', () => {
    const less = paySummary(pay(17914.94, 400, 17000), false);
    expect(keys(less)).toEqual(['SUMMARY_PAID', 'PAID_LESS']);
    expect(less[1].values.amount).toBeCloseTo(514.94, 2);
    expect(keys(paySummary(pay(1000, 40, 1000), false))).toEqual([
      'SUMMARY_PAID',
      'PAID_MORE',
    ]);
    expect(paySummary(pay(1000, 40, 1000), false)[1].values).toEqual({
      amount: 40,
    });
  });

  it('names the earnings when a payment differs with no deductions', () => {
    expect(paySummary(pay(1000, 0, 900), false)).toEqual([
      { key: 'MY_SALARY.PAY.SUMMARY_EARNED', values: { earned: 1000 } },
      { key: 'MY_SALARY.PAY.PAID_LESS', values: { amount: 100 } },
    ]);
  });

  it('says how much more was deducted than earned, without carrying it over', () => {
    expect(paySummary(pay(0, 500), false)).toEqual([
      {
        key: 'MY_SALARY.PAY.SUMMARY',
        values: { earned: 0, deducted: 500, toPay: 0 },
      },
      { key: 'MY_SALARY.PAY.OVER_DEDUCTED', values: { amount: 500 } },
    ]);
    expect(keys(paySummary(pay(120.5, 200), true))).toEqual([
      'SUMMARY_SO_FAR',
      'OVER_DEDUCTED_SO_FAR',
    ]);
    expect(paySummary(pay(120.5, 200), true)[1].values).toEqual({
      amount: 79.5,
    });
    expect(keys(paySummary(pay(100, 100), false))).toEqual(['SUMMARY']);
  });

  it('has every sentence in both languages, no punctuation after an amount', () => {
    for (const key of [
      'SUMMARY',
      'SUMMARY_SO_FAR',
      'SUMMARY_PAID',
      'SUMMARY_EARNED',
      'PAID_LESS',
      'PAID_MORE',
      'OVER_DEDUCTED',
      'OVER_DEDUCTED_SO_FAR',
    ] as const) {
      expect(en.MY_SALARY.PAY[key]).toBeTruthy();
      const arabic = ar.MY_SALARY.PAY[key];
      expect(arabic).toBeTruthy();
      // "ج.م." ends in a full stop: nothing may follow it directly
      expect(arabic).not.toMatch(/\}\}[.,:،؛]/);
    }
  });
});

describe('salary amounts', () => {
  const plain = (s: string) => s.replace(/\s/g, ' ');

  it('shows two decimals when an amount is not whole, none when it is', () => {
    expect(plain(salaryMoney(100.5, 'en-u-nu-latn'))).toBe('EGP 100.50');
    expect(plain(salaryMoney(100, 'en-u-nu-latn'))).toBe('EGP 100');
    expect(plain(salaryMoney(17514.94, 'en-u-nu-latn'))).toBe('EGP 17,514.94');
    expect(plain(salaryMoney(99.999, 'en-u-nu-latn'))).toBe('EGP 100');
    expect(plain(salaryMoney(240.75, 'en-u-nu-latn', 'EGP', 0))).toBe(
      'EGP 241',
    );
    expect(salaryMoney(100.5, 'ar-u-nu-latn')).toContain('100.50');
  });

  it('falls back to a plain number for no or an unknown currency', () => {
    expect(salaryMoney(12.5, 'en-u-nu-latn', '')).toBe('12.50');
    expect(salaryMoney(12, 'en-u-nu-latn', 'NOPE!')).toBe('12 NOPE!');
  });
});

describe('dates with no time', () => {
  it('reads a date-only string as that local day', () => {
    const day = parseSalaryDate('2026-11-05');
    expect([day.getFullYear(), day.getMonth(), day.getDate()]).toEqual([
      2026, 10, 5,
    ]);
    expect(day.getHours()).toBe(0);
  });

  it('reads a full timestamp as given', () => {
    expect(parseSalaryDate('2026-11-05T10:00:00Z').getTime()).toBe(
      Date.UTC(2026, 10, 5, 10),
    );
  });
});
