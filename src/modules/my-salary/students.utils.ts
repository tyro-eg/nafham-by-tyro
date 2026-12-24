import {
  paidHours,
  rateProblem,
  splitCourse,
  type MySalaryLine,
  type RateProblem,
} from './my-salary.utils';

/** A student's lessons on one course at one rate */
export interface StudentRate {
  key: string;
  course: string;
  /** Per hour; null when no rate is set */
  rate: number | null;
  /** Why the lessons add nothing to the salary yet; null when they do */
  problem: RateProblem | null;
  group: boolean;
  /** Below the current rate of the course */
  old: boolean;
  sessions: number;
  hours: number;
  amount: number;
}

/** Lessons and free trials apart, and both together */
export interface SalarySplit {
  sessions: number;
  hours: number;
  sessionAmount: number;
  trials: number;
  trialHours: number;
  trialAmount: number;
  amount: number;
}

/** A line of the "Per student" table */
export interface SalaryStudent extends SalarySplit {
  id: number;
  name: string;
  courses: string[];
  /** Lessons only, course by course, the highest rate first */
  rates: StudentRate[];
}

const isTrial = (line: MySalaryLine) => line.session_type === 'trial';
const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);
/** Added up in piastres, so the parts always come to the whole */
const money = (parts: { amount: number }[]) =>
  sum(parts.map((part) => Math.round(part.amount * 100))) / 100;
const hoursOf = (lines: MySalaryLine[]) => sum(lines.map(paidHours));

export const splitTotals = (lines: MySalaryLine[]): SalarySplit => {
  const trials = lines.filter(isTrial);
  const lessons = lines.filter((line) => !isTrial(line));
  return {
    sessions: lessons.length,
    hours: hoursOf(lessons),
    sessionAmount: money(lessons),
    trials: trials.length,
    trialHours: hoursOf(trials),
    trialAmount: money(trials),
    amount: money(lines),
  };
};

/** The totals of the students shown: the table's last line */
export const studentTotals = (
  students: SalaryStudent[],
): Omit<SalarySplit, 'sessionAmount' | 'trialAmount'> => ({
  sessions: sum(students.map((s) => s.sessions)),
  hours: sum(students.map((s) => s.hours)),
  trials: sum(students.map((s) => s.trials)),
  trialHours: sum(students.map((s) => s.trialHours)),
  amount: money(students),
});

const groupBy = <T>(
  items: T[],
  keyOf: (item: T) => string,
): [string, T[]][] => {
  const groups = new Map<string, T[]>();
  items.forEach((item) => {
    const key = keyOf(item);
    const group = groups.get(key);
    if (group) group.push(item);
    else groups.set(key, [item]);
  });
  return [...groups];
};

/** "IGCSE - Year 10 - Physics" as the statement writes it: subject first */
export const whatFor = (course?: string | null): string => {
  const { subject, stage, curriculum } = splitCourse(course);
  return [subject, stage, curriculum].filter(Boolean).join(' · ');
};

/** The rate for sorting; a missing or broken one comes last */
const usable = ({ rate, problem }: StudentRate) =>
  problem || rate === null ? -1 : rate;

const ratesOf = (lessons: MySalaryLine[]): StudentRate[] =>
  groupBy(lessons, (line) =>
    [line.grade_subject_id, line.rate, !!line.group, !!line.on_old_rate].join(
      '|',
    ),
  )
    .map(([key, lines]) => ({
      key,
      course: whatFor(lines[0].course),
      rate: lines[0].rate,
      problem: rateProblem(lines[0]),
      group: !!lines[0].group,
      old: !!lines[0].on_old_rate,
      sessions: lines.length,
      hours: hoursOf(lines),
      amount: money(lines),
    }))
    .sort(
      (a, b) =>
        a.course.localeCompare(b.course) ||
        Number(a.group) - Number(b.group) ||
        usable(b) - usable(a),
    );

/** The month's paid lessons, a line per student */
export const byStudent = (lines: MySalaryLine[]): SalaryStudent[] =>
  groupBy(lines, (line) => String(line.student_id)).map(([, own]) => ({
    ...splitTotals(own),
    id: own[0].student_id,
    name: own[0].student_name || '',
    courses: [...new Set(own.map((line) => whatFor(line.course)))].filter(
      Boolean,
    ),
    rates: ratesOf(own.filter((line) => !isTrial(line))),
  }));

export type StudentSort =
  | 'name'
  | 'sessions'
  | 'hours'
  | 'trials'
  | 'rate'
  | 'amount';

/** The rate a student is sorted by: their highest usable one, else -1 */
const topRate = (student: SalaryStudent) =>
  Math.max(-1, ...student.rates.map(usable));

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

/** How many students had lessons at an old rate */
export const onOldRate = (students: SalaryStudent[]): number =>
  students.filter((s) => s.rates.some((part) => part.old)).length;
