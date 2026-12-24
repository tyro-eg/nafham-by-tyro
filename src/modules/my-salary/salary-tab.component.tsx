import { FC, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { InputAdornment, Skeleton, TextField } from '@mui/material';
import {
  InfoOutlined,
  PaymentsRounded,
  RemoveCircleOutlineRounded,
  SearchRounded,
  TaskAltRounded,
} from '@mui/icons-material';

import { useMySalary } from '../../hooks/useMySalary';
import { formatHours } from '../dashboard/dashboard.utils';
import LoadError from './load-error.component';
import SessionList from './session-list.component';
import StudentTable from './student-table.component';
import { parseSalaryDate, paySummary, toSalaryReport } from './my-salary.utils';
import { byStudent, matches, splitTotals, tierCounts } from './students.utils';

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
  const split = useMemo(() => splitTotals(report.lines), [report.lines]);
  const tiers = tierCounts(students);
  const shownStudents = students.filter((student) =>
    matches(search, student.name, ...student.courses),
  );
  const shownLines = report.lines.filter((line) =>
    matches(search, line.student_name, line.course),
  );
  const nothingFound =
    (view === 'students' ? shownStudents : shownLines).length === 0;

  const formatDate = (iso: string) =>
    new Date(iso).toLocaleDateString(locale, {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
    });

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
      <section className="sal-receipt" aria-busy={loading}>
        <div className="sal-receipt__total">
          <span>
            {t(
              isCurrentMonth
                ? 'MY_SALARY.STATS.EARNED_MTD'
                : 'MY_SALARY.STATS.EARNED_MONTH',
            )}
          </span>
          {loading ? (
            <Skeleton width={160} height={52} />
          ) : (
            <strong>{egp(report.amount)}</strong>
          )}
        </div>
        {!loading && (
          <dl className="sal-receipt__parts">
            <div>
              <dt>{t('MY_SALARY.RECEIPT.SESSIONS')}</dt>
              <dd>{egp(split.amount)}</dd>
              <dd className="muted">
                {t('MY_SALARY.SESSIONS.HINT', { count: split.sessions })} ·{' '}
                {t('MY_SALARY.HOURS', { hours: formatHours(split.hours) })}
              </dd>
            </div>
            <div>
              <dt>{t('MY_SALARY.RECEIPT.TRIALS')}</dt>
              <dd>{egp(split.trialAmount)}</dd>
              <dd className="muted">
                {t('MY_SALARY.SESSIONS.HINT', { count: split.trials })} ·{' '}
                {t('MY_SALARY.HOURS', { hours: formatHours(split.trialHours) })}
              </dd>
            </div>
            <div>
              <dt>{t('MY_SALARY.STATS.AVG_RATE')}</dt>
              <dd>
                {report.pricedHours
                  ? egp(report.amount / report.pricedHours, 0)
                  : '–'}
              </dd>
              <dd className="muted">
                {t('MY_SALARY.STUDENTS_TOTAL', { count: students.length })}
              </dd>
            </div>
          </dl>
        )}
      </section>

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

      {/* ---------- Deductions and payment (set by managers) ---------- */}
      {!loading && (report.deductions.length > 0 || report.paid) && (
        <section className="sal-card sal-pay">
          <header className="sal-card__header">
            <h2>{t('MY_SALARY.PAY.TITLE')}</h2>
            <span className="sal-card__hint">{t('MY_SALARY.PAY.HINT')}</span>
          </header>
          {report.paid && (
            <p className="sal-pay__paid">
              <TaskAltRounded aria-hidden="true" />
              {t('MY_SALARY.PAY.PAID', {
                date: parseSalaryDate(report.paid.paidOn).toLocaleDateString(
                  locale,
                  {
                    day: 'numeric',
                    month: 'long',
                    year: 'numeric',
                  },
                ),
                amount: egp(report.paid.amount),
              })}
            </p>
          )}
          {report.deductions.length > 0 && (
            <ul className="sal-pay__list">
              {report.deductions.map((deduction) => (
                <li key={deduction.id} className="sal-pay__item">
                  <RemoveCircleOutlineRounded aria-hidden="true" />
                  {/* The date follows the reason's language and side */}
                  <div className="sal-pay__body" dir="auto">
                    <span className="sal-pay__note">{deduction.note}</span>
                    <span className="sal-pay__date">
                      {t('MY_SALARY.PAY.ADDED_ON', {
                        date: formatDate(deduction.createdAt),
                      })}
                    </span>
                  </div>
                  <span className="sal-pay__amount">
                    −{egp(deduction.amount)}
                  </span>
                </li>
              ))}
            </ul>
          )}
          {paySummary(report, isCurrentMonth).map((line) => (
            <p key={line.key} className="sal-pay__summary">
              {t(
                line.key,
                Object.fromEntries(
                  Object.entries(line.values).map(([name, value]) => [
                    name,
                    egp(value),
                  ]),
                ),
              )}
            </p>
          ))}
        </section>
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
            {tiers.old + tiers.new > 0 && (
              <span className="sal-card__hint">
                {t('MY_SALARY.TIER.ON_NEW', { count: tiers.new })} ·{' '}
                {t('MY_SALARY.TIER.ON_OLD', { count: tiers.old })}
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
