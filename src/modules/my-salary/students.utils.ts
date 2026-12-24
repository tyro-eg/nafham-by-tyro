import {
  splitCourse,
  type MySalaryLine,
  type RateTier,
} from './my-salary.utils';

/** A student's lessons on one course at one rate */
export interface StudentRate {
  key: string;
  course: string;
  /** Per hour; null when no rate is set */
  rate: number | null;
  /** The rate is an imported placeholder: nothing is paid until it's fixed */
  looksWrong: boolean;
  group: boolean;
  /** undefined when the backend doesn't say */
  tier?: RateTier | null;
  sessions: number;
  hours: number;
  amount: number;
}

/** A line of the "Per student" table */
export interface SalaryStudent {
  id: number;
  name: string;
  courses: string[];
  /** Lessons, free trials apart; most earned first, empty for a trial only */
  rates: StudentRate[];
  sessions: number;
  hours: number;
  trials: number;
  trialHours: number;
  /** Everything the student brought in, free trials included */
  amount: number;
}

/** Lessons and free trials apart; together they are the month's total */
export interface SalarySplit {
  sessions: number;
  hours: number;
  amount: number;
  trials: number;
  trialHours: number;
  trialAmount: number;
}

const HOUR = 60 * 60 * 1000;

/**
 * The hours paid for a lesson, not rounded: the backend rounds each line to
 * two decimals, so three 50-minute lessons would add up to 2.49.
 */
export const paidHours = (line: MySalaryLine): number => {
  const hours =
    (new Date(line.end_time).getTime() - new Date(line.start_time).getTime()) /
    HOUR;
  return line.status === 'cancelled'
    ? hours * (line.tutor_paid_fraction ?? 1)
    : hours;
};

const isTrial = (line: MySalaryLine) => line.session_type === 'trial';
const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);
/** Added up in piastres, so the parts always come to the whole */
const money = (lines: MySalaryLine[]) =>
  sum(lines.map((line) => Math.round(line.amount * 100))) / 100;
const hoursOf = (lines: MySalaryLine[]) => sum(lines.map(paidHours));

export const splitTotals = (lines: MySalaryLine[]): SalarySplit => {
  const trials = lines.filter(isTrial);
  const lessons = lines.filter((line) => !isTrial(line));
  return {
    sessions: lessons.length,
    hours: hoursOf(lessons),
    amount: money(lessons),
    trials: trials.length,
    trialHours: hoursOf(trials),
    trialAmount: money(trials),
  };
};

const groupBy = <T>(items: T[], keyOf: (item: T) => string): T[][] => {
  const groups = new Map<string, T[]>();
  items.forEach((item) => {
    const key = keyOf(item);
    groups.set(key, [...(groups.get(key) ?? []), item]);
  });
  return [...groups.values()];
};

/** "IGCSE - Year 10 - Physics" as the statement writes it: subject first */
export const whatFor = (course?: string | null): string => {
  const { subject, stage, curriculum } = splitCourse(course);
  return [subject, stage, curriculum].filter(Boolean).join(' · ');
};

const ratesOf = (lessons: MySalaryLine[]): StudentRate[] =>
  groupBy(lessons, (line) =>
    [line.grade_subject_id, line.rate, !!line.group, line.rate_tier].join('|'),
  )
    .map((lines) => ({
      key: [
        lines[0].grade_subject_id,
        lines[0].rate,
        !!lines[0].group,
        lines[0].rate_tier,
      ].join('|'),
      course: whatFor(lines[0].course),
      rate: lines[0].rate,
      looksWrong: lines[0].flags.includes('rate_looks_wrong'),
      group: !!lines[0].group,
      tier: lines[0].rate_tier,
      sessions: lines.length,
      hours: hoursOf(lines),
      amount: money(lines),
    }))
    .sort((a, b) => b.amount - a.amount);

/** The month's paid lessons, a line per student */
export const byStudent = (lines: MySalaryLine[]): SalaryStudent[] =>
  groupBy(lines, (line) => String(line.student_id)).map((own) => {
    const lessons = own.filter((line) => !isTrial(line));
    const split = splitTotals(own);
    return {
      id: own[0].student_id,
      name: own[0].student_name || '',
      courses: [...new Set(own.map((line) => whatFor(line.course)))].filter(
        Boolean,
      ),
      rates: ratesOf(lessons),
      sessions: split.sessions,
      hours: split.hours,
      trials: split.trials,
      trialHours: split.trialHours,
      amount: money(own),
    };
  });

export type StudentSort =
  | 'name'
  | 'sessions'
  | 'hours'
  | 'trials'
  | 'rate'
  | 'amount';

/** The rate a student is sorted by: their highest, -1 without one */
const topRate = (student: SalaryStudent) =>
  Math.max(-1, ...student.rates.map((part) => part.rate ?? -1));

export const sortStudents = (
  students: SalaryStudent[],
  by: StudentSort,
  descending: boolean,
): SalaryStudent[] => {
  const way = descending ? -1 : 1;
  const value = (s: SalaryStudent) =>
    by === 'rate' ? topRate(s) : by === 'name' ? 0 : s[by];
  return [...students].sort(
    (a, b) =>
      way *
        (by === 'name' ? a.name.localeCompare(b.name) : value(a) - value(b)) ||
      a.name.localeCompare(b.name),
  );
};

/** Whether what was typed is in any of the texts, whatever its case */
export const matches = (
  query: string,
  ...texts: (string | null | undefined)[]
): boolean => {
  const wanted = query.trim().toLocaleLowerCase();
  return (
    !wanted || texts.some((text) => text?.toLocaleLowerCase().includes(wanted))
  );
};

/** How many students had lessons at the old rate, and at the new one */
export const tierCounts = (
  students: SalaryStudent[],
): Record<RateTier, number> => {
  const at = (tier: RateTier) =>
    students.filter((s) => s.rates.some((part) => part.tier === tier)).length;
  return { old: at('old'), new: at('new') };
};
