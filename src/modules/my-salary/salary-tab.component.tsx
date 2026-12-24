import { FC, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { InputAdornment, Skeleton, TextField } from '@mui/material';
import {
  InfoOutlined,
  PaymentsRounded,
  SearchRounded,
} from '@mui/icons-material';

import { useMySalary } from '../../hooks/useMySalary';
import LoadError from './load-error.component';
import PayCard from './pay-card.component';
import Receipt from './receipt.component';
import SessionList from './session-list.component';
import StudentTable from './student-table.component';
import { toSalaryReport } from './my-salary.utils';
import { byStudent, matches, onOldRate } from './students.utils';

interface SalaryTabProps {
  /** "2026-11" */
  month: string;
  isCurrentMonth: boolean;
  locale: string;
  egp: (value: number, decimals?: number) => string;
}

const VIEWS = ['students', 'sessions'] as const;

/** One month's pay: the total, then a line per student or every session */
const SalaryTab: FC<SalaryTabProps> = ({
  month,
  isCurrentMonth,
  locale,
  egp,
}) => {
  const { t } = useTranslation();
  const [view, setView] = useState<(typeof VIEWS)[number]>('students');
  const [search, setSearch] = useState('');

  const query = useMySalary(month);
  const loading = query.isLoading;
  const report = useMemo(() => toSalaryReport(query.data), [query.data]);
  const students = useMemo(() => byStudent(report.lines), [report.lines]);
  const oldRates = onOldRate(students);
  const shownStudents = students.filter((student) =>
    matches(search, student.name, ...student.courses),
  );
  const shownLines = report.lines.filter((line) =>
    matches(search, line.student_name, line.course),
  );
  const nothingFound =
    (view === 'students' ? shownStudents : shownLines).length === 0;

  // Failed with nothing to show: say so instead of an empty month
  if (query.isError && !query.data) {
    return (
      <LoadError
        onRetry={() => void query.refetch()}
        retrying={query.isFetching}
      />
    );
  }

  return (
    <>
      <Receipt
        report={report}
        students={students.length}
        isCurrentMonth={isCurrentMonth}
        loading={loading}
        egp={egp}
      />

      {isCurrentMonth && report.upcomingSessions > 0 && !loading && (
        <div className="sal-projection">
          <PaymentsRounded aria-hidden="true" />
          <p>
            {t('MY_SALARY.PROJECTION', {
              count: report.upcomingSessions,
              amount: egp(report.upcomingAmount),
            })}
          </p>
        </div>
      )}

      {!loading && (report.deductions.length > 0 || report.paid) && (
        <PayCard
          report={report}
          isCurrentMonth={isCurrentMonth}
          locale={locale}
          egp={egp}
        />
      )}

      <section className="sal-card">
        <header className="sal-card__header">
          <div>
            <h2>
              {t(
                view === 'students'
                  ? 'MY_SALARY.BREAKDOWN.TITLE'
                  : 'MY_SALARY.SESSIONS.TITLE',
              )}
            </h2>
            {oldRates > 0 && (
              <span className="sal-card__hint">
                {t('MY_SALARY.ON_OLD_RATE', { count: oldRates })}
              </span>
            )}
          </div>
          <div
            className="sal-views"
            role="group"
            aria-label={t('MY_SALARY.VIEW.LABEL')}
          >
            {VIEWS.map((key) => (
              <button
                key={key}
                type="button"
                aria-pressed={view === key}
                className={view === key ? 'is-on' : undefined}
                onClick={() => setView(key)}
              >
                {t(
                  key === 'students'
                    ? 'MY_SALARY.VIEW.STUDENTS'
                    : 'MY_SALARY.VIEW.SESSIONS',
                )}
              </button>
            ))}
          </div>
        </header>

        {loading && <Skeleton variant="rounded" height={160} />}
        {!loading && report.lines.length === 0 && (
          <p className="sal-empty">
            {isCurrentMonth
              ? t('MY_SALARY.EMPTY_MTD')
              : t('MY_SALARY.EMPTY_MONTH')}
          </p>
        )}
        {report.lines.length > 0 && (
          <>
            <TextField
              className="sal-search"
              size="small"
              fullWidth
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder={t('MY_SALARY.SEARCH')}
              slotProps={{
                htmlInput: { 'aria-label': t('MY_SALARY.SEARCH') },
                input: {
                  type: 'search',
                  startAdornment: (
                    <InputAdornment position="start">
                      <SearchRounded aria-hidden="true" />
                    </InputAdornment>
                  ),
                },
              }}
            />
            {nothingFound && (
              <p className="sal-empty">{t('MY_SALARY.NOT_FOUND')}</p>
            )}
            {!nothingFound && view === 'students' && (
              <StudentTable students={shownStudents} egp={egp} />
            )}
            {!nothingFound && view === 'sessions' && (
              <SessionList lines={shownLines} locale={locale} egp={egp} />
            )}
          </>
        )}

        {report.unpricedSessions > 0 && (
          <p className="sal-warning">
            <InfoOutlined aria-hidden="true" />
            {t('MY_SALARY.UNPRICED', { count: report.unpricedSessions })}
          </p>
        )}
        {report.rateLooksWrongSessions > 0 && (
          <p className="sal-warning">
            <InfoOutlined aria-hidden="true" />
            {t('MY_SALARY.RATE_LOOKS_WRONG', {
              count: report.rateLooksWrongSessions,
            })}
          </p>
        )}
      </section>

      <p className="sal-note">
        <InfoOutlined aria-hidden="true" />
        {t('MY_SALARY.NOTE')}
      </p>
    </>
  );
};

export default SalaryTab;
