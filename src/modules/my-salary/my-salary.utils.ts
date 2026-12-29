export interface CourseParts {
  curriculum: string;
  stage: string;
  subject: string;
}

/** "IGCSE - Grade 10 - Mathematics" -> curriculum / stage / subject */
export const splitCourse = (fullCourseName?: string | null): CourseParts => {
  const parts = (fullCourseName || '').split(' - ').map((p) => p.trim());
  if (parts.length >= 3) {
    return {
      curriculum: parts[0],
      stage: parts.slice(1, -1).join(' - '),
      subject: parts[parts.length - 1],
    };
  }
  if (parts.length === 2) {
    return { curriculum: parts[0], stage: '', subject: parts[1] };
  }
  return { curriculum: '', stage: '', subject: parts[0] || '' };
};

/** Rates and amounts from GET /my_salary are in EGP */
export const SALARY_CURRENCY = 'EGP';

export interface MySalaryLine {
  session_id: number;
  start_time: string;
  end_time: string;
  student_id: number;
  student_name: string | null;
  grade_subject_id: number;
  course: string | null;
  session_type: 'regular' | 'trial';
  status: string;
  hours: number;
  /** Per hour, null when the session has no rate yet */
  rate: number | null;
  amount: number;
  /** False for sessions not paid (yet): missed but unconfirmed, or not closed */
  paid: boolean;
  /** A session the family cancelled late: the share paid (0.5 or 1) */
  tutor_paid_fraction?: number;
  /**
   * How many hours before the start the family cancelled: null when no
   * cancel time is on record, negative when it was cancelled after the start
   */
  cancel_notice_hours?: number | null;
  /** A group lesson: paid at the group rate, which raises don't change */
  group?: boolean;
  /**
   * Paid below the current rate of its course: the hours were bought before
   * a raise. Missing from an older backend.
   */
  on_old_rate?: boolean;
  /** A free trial: `rate` is for the whole trial. Missing from an older backend. */
  per_trial?: boolean;
  flags: string[];
}

export interface MySalaryResponse {
  month: string;
  totals: {
    sessions: number;
    completed: number;
    missed: number;
    trials: number;
    hours: number;
    amount: number;
    unpriced: number;
    /** A rate above any tutor's (imported placeholder): not paid until fixed */
    rate_looks_wrong?: number;
  };
  lines: MySalaryLine[];
  /** Sessions still booked later this month, at their rate */
  upcoming: { sessions: number; amount: number };
  /**
   * What managers set on the Admin's tutor Pay page: deductions (with the
   * reason they typed) and the day the month was paid. Missing from a backend
   * older than that page.
   */
  pay?: {
    deducted: number;
    to_pay: number;
    deductions: {
      id: number;
      amount: number;
      note: string;
      created_at: string;
    }[];
    paid: { amount: number; paid_on: string } | null;
  };
}

export interface SalaryDeduction {
  id: number;
  amount: number;
  note: string;
  createdAt: string;
}

export interface SalaryReport {
  /** Paid sessions only, newest first */
  lines: MySalaryLine[];
  hours: number;
  sessions: number;
  amount: number;
  /** Paid sessions with no hourly rate yet (they add nothing to the total) */
  unpricedSessions: number;
  /**
   * Paid sessions whose rate is above any tutor's (an imported placeholder):
   * they have a rate, a wrong one, and add nothing until it is corrected
   */
  rateLooksWrongSessions: number;
  upcomingAmount: number;
  upcomingSessions: number;
  /**
   * Hours paid by the hour with a usable rate, and what they came to: for the
   * average. A trial is paid once, so it is not in it.
   */
  pricedHours: number;
  pricedAmount: number;
  /** Taken off the month by a manager, with the reason */
  deductions: SalaryDeduction[];
  deducted: number;
  /** Earned less deducted; null when the backend doesn't say */
  toPay: number | null;
  /** When the month was paid, and how much */
  paid: { amount: number; paidOn: string } | null;
}

/** "2026-11" for the month `offset` months from `now` (0 = this month) */
export const monthKey = (now: Date, offset: number): string => {
  const d = new Date(now.getFullYear(), now.getMonth() + offset, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
};

export const EMPTY_REPORT: SalaryReport = {
  lines: [],
  hours: 0,
  sessions: 0,
  amount: 0,
  unpricedSessions: 0,
  rateLooksWrongSessions: 0,
  upcomingAmount: 0,
  upcomingSessions: 0,
  pricedHours: 0,
  pricedAmount: 0,
  deductions: [],
  deducted: 0,
  toPay: null,
  paid: null,
};

const HOUR = 60 * 60 * 1000;

/**
 * The hours paid for a lesson, not rounded: the backend rounds each line to
 * two decimals, so three 50-minute lessons would add up to 2.49.
 */
export const paidHours = (line: MySalaryLine): number =>
  (new Date(line.end_time).getTime() - new Date(line.start_time).getTime()) /
  HOUR;

export type RateProblem = 'NO_RATE' | 'WRONG_RATE';

/**
 * Why a lesson adds nothing to the salary yet: no rate (or a rate of 0), or
 * an imported placeholder far above any tutor's. The key of its wording.
 */
export const rateProblem = (
  line: Pick<MySalaryLine, 'rate' | 'flags'>,
): RateProblem | null => {
  if (!line.rate || line.flags.includes('unpriced')) return 'NO_RATE';
  return line.flags.includes('rate_looks_wrong') ? 'WRONG_RATE' : null;
};

/** The page's view of GET /my_salary: only what the tutor is paid for */
export const toSalaryReport = (data?: MySalaryResponse): SalaryReport => {
  if (!data) return EMPTY_REPORT;
  const lines = data.lines
    .filter((line) => line.paid)
    .sort(
      (a, b) =>
        new Date(b.start_time).getTime() - new Date(a.start_time).getTime(),
    );
  const priced = lines.filter((line) => !line.per_trial && !rateProblem(line));
  return {
    lines,
    hours: data.totals.hours,
    sessions: data.totals.sessions,
    amount: data.totals.amount,
    unpricedSessions: data.totals.unpriced,
    rateLooksWrongSessions: data.totals.rate_looks_wrong ?? 0,
    upcomingAmount: data.upcoming.amount,
    upcomingSessions: data.upcoming.sessions,
    pricedHours: priced.reduce((acc, line) => acc + paidHours(line), 0),
    pricedAmount: priced.reduce((acc, line) => acc + line.amount, 0),
    deductions: (data.pay?.deductions ?? []).map((deduction) => ({
      id: deduction.id,
      amount: deduction.amount,
      note: deduction.note,
      createdAt: deduction.created_at,
    })),
    deducted: data.pay?.deducted ?? 0,
    toPay: data.pay ? data.pay.to_pay : null,
    paid: data.pay?.paid
      ? { amount: data.pay.paid.amount, paidOn: data.pay.paid.paid_on }
      : null,
  };
};

/**
 * The notice of a late cancel as the chip can say it ("cancelled 3 h
 * before"), or null when there is nothing sensible to say: no cancel time
 * on record, or cancelled at or after the start.
 */
export const lateCancelNotice = (hours?: number | null): number | null =>
  typeof hours === 'number' && Number.isFinite(hours) && hours > 0
    ? hours
    : null;

/**
 * The chip on a session paid although cancelled (the family cancelled
 * late): which sentence, and the hours it names when they are known.
 * Null for every other session.
 */
export const lateCancelChip = (
  line: Pick<
    MySalaryLine,
    'status' | 'tutor_paid_fraction' | 'cancel_notice_hours'
  >,
): { key: string; hours: number | null } | null => {
  if (line.status !== 'cancelled' || !line.tutor_paid_fraction) return null;
  const hours = lateCancelNotice(line.cancel_notice_hours);
  return {
    key: `MY_SALARY.LATE_CANCEL_FULL${hours === null ? '_PLAIN' : ''}`,
    hours,
  };
};

/**
 * The chip that says what kind of paid session a line is: a free trial
 * (completed, or cancelled late by the family) and a session the student
 * missed, with a free trial the student missed named as both. Null for a
 * completed regular session and for a regular late cancel (its own chip
 * says enough).
 */
export const sessionKindChip = (
  line: Pick<MySalaryLine, 'status' | 'session_type'>,
): string | null => {
  const trial = line.session_type === 'trial';
  if (line.status === 'missed') {
    return trial
      ? 'MY_SALARY.TRIAL_STUDENT_MISSED'
      : 'MY_SALARY.STUDENT_MISSED';
  }
  return trial ? 'MY_SALARY.FREE_TRIAL' : null;
};

/**
 * A date the backend sends with no time ("2026-11-05", the day a month was
 * paid) as that day at local midnight: `new Date("2026-11-05")` is UTC
 * midnight, which is the day before west of UTC. Anything else as given.
 */
export const parseSalaryDate = (value: string): Date => {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  return match
    ? new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]))
    : new Date(value);
};

/**
 * An amount for the salary screens: no decimals when it is whole, else
 * exactly `decimals` of them ("EGP 100", "EGP 100.50", never "EGP 100.5").
 */
export const salaryMoney = (
  value: number,
  locale: string,
  currency: string = SALARY_CURRENCY,
  decimals = 2,
): string => {
  const scale = 10 ** decimals;
  const whole = Math.round(value * scale) % scale === 0;
  const digits = {
    maximumFractionDigits: decimals,
    minimumFractionDigits: whole ? 0 : decimals,
  };
  try {
    if (currency) {
      return new Intl.NumberFormat(locale, {
        style: 'currency',
        currency,
        ...digits,
      }).format(value);
    }
  } catch {
    // Unknown currency code: fall through to a plain number
  }
  return `${new Intl.NumberFormat(locale, digits).format(value)}${
    currency ? ` ${currency}` : ''
  }`;
};

/** One sentence under the deductions: its key and the amounts it names */
export interface PaySummaryLine {
  key: string;
  values: Record<string, number>;
}

const cents = (value: number) => Math.round(value * 100);

/**
 * The sentences under the deductions and payment, in order: what the month
 * came to (so far, for the month still running), how far the payment was
 * from that, and how much more was deducted than earned. Empty for a
 * backend without the Pay page, and when there is nothing to work out.
 */
export const paySummary = (
  report: Pick<SalaryReport, 'amount' | 'deducted' | 'toPay' | 'paid'>,
  isCurrentMonth: boolean,
): PaySummaryLine[] => {
  if (report.toPay === null) return [];
  const { amount: earned, deducted, toPay, paid } = report;
  const lines: PaySummaryLine[] = [];
  const paidOff = paid ? cents(paid.amount) - cents(toPay) : 0;

  if (cents(deducted) > 0) {
    let key = 'MY_SALARY.PAY.SUMMARY';
    if (paid) key = 'MY_SALARY.PAY.SUMMARY_PAID';
    else if (isCurrentMonth) key = 'MY_SALARY.PAY.SUMMARY_SO_FAR';
    lines.push({ key, values: { earned, deducted, toPay } });
  } else if (paidOff !== 0) {
    lines.push({ key: 'MY_SALARY.PAY.SUMMARY_EARNED', values: { earned } });
  }

  if (paidOff !== 0) {
    lines.push({
      key: paidOff < 0 ? 'MY_SALARY.PAY.PAID_LESS' : 'MY_SALARY.PAY.PAID_MORE',
      values: { amount: Math.abs(paidOff) / 100 },
    });
  }

  if (cents(deducted) > cents(earned)) {
    lines.push({
      key:
        isCurrentMonth && !paid
          ? 'MY_SALARY.PAY.OVER_DEDUCTED_SO_FAR'
          : 'MY_SALARY.PAY.OVER_DEDUCTED',
      values: { amount: (cents(deducted) - cents(earned)) / 100 },
    });
  }
  return lines;
};
