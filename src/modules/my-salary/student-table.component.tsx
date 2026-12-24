import { FC, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  ArrowDownwardRounded,
  ArrowUpwardRounded,
  UnfoldMoreRounded,
} from '@mui/icons-material';

import { formatHours } from '../dashboard/dashboard.utils';
import OldRate from './old-rate.component';
import {
  sortStudents,
  type SalaryStudent,
  type StudentRate,
  type StudentSort,
} from './students.utils';

interface StudentTableProps {
  students: SalaryStudent[];
  egp: (value: number) => string;
}

const total = (values: number[]) => values.reduce((a, b) => a + b, 0);

/** The month, a line per student; one with several rates opens into them */
const StudentTable: FC<StudentTableProps> = ({ students, egp }) => {
  const { t } = useTranslation();
  const [sort, setSort] = useState<{ by: StudentSort; down: boolean }>({
    by: 'amount',
    down: true,
  });
  const rows = useMemo(
    () => sortStudents(students, sort.by, sort.down),
    [students, sort],
  );
  const label = (column: string) => t(`MY_SALARY.COLS.${column}`);

  const head = (by: StudentSort, column: string, numeric = true) => {
    const on = sort.by === by;
    const Icon = !on
      ? UnfoldMoreRounded
      : sort.down
        ? ArrowDownwardRounded
        : ArrowUpwardRounded;
    return (
      <th
        className={numeric ? 'num' : undefined}
        aria-sort={on ? (sort.down ? 'descending' : 'ascending') : 'none'}
      >
        <button
          type="button"
          className={`sal-sort${on ? ' is-on' : ''}`}
          onClick={() => setSort({ by, down: on ? !sort.down : by !== 'name' })}
        >
          {label(column)}
          <Icon aria-hidden="true" />
        </button>
      </th>
    );
  };

  const rateCell = (part: StudentRate) => (
    <td data-label={label('RATE')} className="num">
      {part.rate === null || part.looksWrong ? (
        <span className="sal-missing">
          {t(part.looksWrong ? 'MY_SALARY.WRONG_RATE' : 'MY_SALARY.NO_RATE')}
        </span>
      ) : (
        <span className="sal-rate">
          {part.old && <OldRate />}
          <span>{t('MY_SALARY.PER_HOUR', { amount: egp(part.rate) })}</span>
        </span>
      )}
    </td>
  );

  const trialsCell = (
    student: Pick<SalaryStudent, 'trials' | 'trialHours'>,
  ) => (
    <td
      data-label={label('TRIALS')}
      className={student.trials ? 'num' : 'num none'}
    >
      {student.trials
        ? t('MY_SALARY.TRIALS_CELL', {
            count: student.trials,
            hours: formatHours(student.trialHours),
          })
        : '–'}
    </td>
  );

  return (
    <div className="sal-table-wrap">
      <table className="sal-table">
        <thead>
          <tr>
            {head('name', 'STUDENT', false)}
            <th>{label('WHAT_FOR')}</th>
            {head('sessions', 'SESSIONS')}
            {head('hours', 'HOURS')}
            {head('trials', 'TRIALS')}
            {head('rate', 'RATE')}
            {head('amount', 'AMOUNT')}
          </tr>
        </thead>
        <tbody>
          {rows.map((student) => {
            const several = student.rates.length > 1;
            return [
              <tr
                key={student.id}
                className={several ? 'has-parts' : undefined}
              >
                <th scope="row" className="strong">
                  <bdi>{student.name || '–'}</bdi>
                </th>
                <td data-label={label('WHAT_FOR')} className="wrap">
                  <bdi>{student.courses.join(', ') || '–'}</bdi>
                </td>
                <td
                  data-label={label('SESSIONS')}
                  className={student.sessions ? 'num' : 'num none'}
                >
                  {student.sessions || '–'}
                </td>
                <td
                  data-label={label('HOURS')}
                  className={student.sessions ? 'num' : 'num none'}
                >
                  {student.sessions ? formatHours(student.hours) : '–'}
                </td>
                {trialsCell(student)}
                {student.rates.length === 1 ? (
                  rateCell(student.rates[0])
                ) : (
                  <td data-label={label('RATE')} className="num muted">
                    {several
                      ? t('MY_SALARY.SEVERAL_RATES', {
                          count: student.rates.length,
                        })
                      : t('MY_SALARY.TRIAL_ONLY')}
                  </td>
                )}
                <td data-label={label('AMOUNT')} className="num strong">
                  {egp(student.amount)}
                </td>
              </tr>,
              ...(several
                ? student.rates.map((part) => (
                    <tr key={`${student.id}|${part.key}`} className="is-part">
                      <td className="blank" />
                      <td data-label={label('WHAT_FOR')} className="wrap">
                        <bdi>{part.course || '–'}</bdi>
                        {part.group && ` · ${t('MY_SALARY.GROUP_LESSONS')}`}
                      </td>
                      <td data-label={label('SESSIONS')} className="num">
                        {part.sessions}
                      </td>
                      <td data-label={label('HOURS')} className="num">
                        {formatHours(part.hours)}
                      </td>
                      <td className="blank" />
                      {rateCell(part)}
                      <td data-label={label('AMOUNT')} className="num">
                        {egp(part.amount)}
                      </td>
                    </tr>
                  ))
                : []),
            ];
          })}
        </tbody>
        <tfoot>
          <tr>
            <td colSpan={2}>
              {t('MY_SALARY.STUDENTS_TOTAL', { count: students.length })}
            </td>
            <td className="num">{total(students.map((s) => s.sessions))}</td>
            <td className="num">
              {formatHours(total(students.map((s) => s.hours)))}
            </td>
            {trialsCell({
              trials: total(students.map((s) => s.trials)),
              trialHours: total(students.map((s) => s.trialHours)),
            })}
            <td />
            <td className="num">
              {egp(
                total(students.map((s) => Math.round(s.amount * 100))) / 100,
              )}
            </td>
          </tr>
        </tfoot>
      </table>
    </div>
  );
};

export default StudentTable;
