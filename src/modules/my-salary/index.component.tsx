import { FC, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Avatar, Button, IconButton, Skeleton, Tooltip } from '@mui/material';
import {
  AccessTimeRounded,
  AccountBalanceWalletRounded,
  ChevronLeftRounded,
  ChevronRightRounded,
  CloudOffRounded,
  EventAvailableRounded,
  InfoOutlined,
  PaymentsRounded,
  RemoveCircleOutlineRounded,
  TaskAltRounded,
  TrendingUpRounded,
} from '@mui/icons-material';

import { useMySalary } from '../../hooks/useMySalary';
import { useRtlClass } from '../../assets/utils/utils';
import { formatHours } from '../dashboard/dashboard.utils';
import {
  lateCancelChip,
  monthKey,
  parseSalaryDate,
  paySummary,
  salaryMoney,
  SALARY_CURRENCY,
  sessionKindChip,
  toSalaryReport,
} from './my-salary.utils';

import './my-salary.styles.scss';

const MySalary: FC = () => {
  const { t, i18n } = useTranslation();
  const rtlClass = useRtlClass();
  const locale = `${i18n.language}-u-nu-latn`;

  const now = useMemo(() => new Date(), []);
  // 0 = this month, -1 = last month, ...
  const [offset, setOffset] = useState(0);
  const month = useMemo(
    () => new Date(now.getFullYear(), now.getMonth() + offset, 1),
    [now, offset],
  );
  const isCurrentMonth = offset === 0;

  const salaryQuery = useMySalary(monthKey(now, offset));
  const loading = salaryQuery.isLoading;
  // Failed with nothing to show: say so instead of an empty month
  const failed = salaryQuery.isError && !salaryQuery.data;
  const report = useMemo(
    () => toSalaryReport(salaryQuery.data),
    [salaryQuery.data],
  );

  const egp = (value: number, decimals = 2) =>
    salaryMoney(value, locale, SALARY_CURRENCY, decimals);

  const averageRate = report.pricedHours
    ? egp(report.amount / report.pricedHours, 0)
    : '–';

  const monthLabel = month.toLocaleDateString(locale, {
    month: 'long',
    year: 'numeric',
  });
  const formatDate = (iso: string) =>
    new Date(iso).toLocaleDateString(locale, {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
    });
  const formatTime = (iso: string) =>
    new Date(iso).toLocaleTimeString(locale, {
      hour: 'numeric',
      minute: '2-digit',
    });

  const stats = [
    {
      key: 'earned',
      tone: 'mint',
      icon: <AccountBalanceWalletRounded />,
      value: egp(report.amount),
      label: isCurrentMonth
        ? t('MY_SALARY.STATS.EARNED_MTD')
        : t('MY_SALARY.STATS.EARNED_MONTH'),
      highlight: true,
    },
    {
      key: 'sessions',
      tone: 'sky',
      icon: <EventAvailableRounded />,
      value: String(report.sessions),
      label: t('MY_SALARY.STATS.SESSIONS'),
    },
    {
      key: 'hours',
      tone: 'lilac',
      icon: <AccessTimeRounded />,
      value: formatHours(report.hours),
      label: t('MY_SALARY.STATS.HOURS'),
    },
    {
      key: 'rate',
      tone: 'sun',
      icon: <TrendingUpRounded />,
      value: averageRate,
      label: t('MY_SALARY.STATS.AVG_RATE'),
    },
  ];

  const prevIcon = rtlClass ? <ChevronRightRounded /> : <ChevronLeftRounded />;
  const nextIcon = rtlClass ? <ChevronLeftRounded /> : <ChevronRightRounded />;

  return (
    <div className={`my-salary ${rtlClass}`}>
      <div className="container sal-container">
        <header className="sal-header">
          <div>
            <h1 className="sal-header__title">{t('MY_SALARY.TITLE')}</h1>
            <p className="sal-header__subtitle">{t('MY_SALARY.SUBTITLE')}</p>
          </div>
          <div className="sal-month" role="group" aria-label={monthLabel}>
            <IconButton
              onClick={() => setOffset((o) => o - 1)}
              aria-label={t('MY_SALARY.PREV_MONTH')}
            >
              {prevIcon}
            </IconButton>
            <span className="sal-month__label">
              {monthLabel}
              {isCurrentMonth && (
                <span className="sal-month__badge">{t('MY_SALARY.MTD')}</span>
              )}
            </span>
            <IconButton
              onClick={() => setOffset((o) => Math.min(0, o + 1))}
              disabled={isCurrentMonth}
              aria-label={t('MY_SALARY.NEXT_MONTH')}
            >
              {nextIcon}
            </IconButton>
          </div>
        </header>

        {failed && (
          <div className="sal-error" role="alert">
            <CloudOffRounded aria-hidden="true" />
            <p>{t('MY_SALARY.LOAD_ERROR')}</p>
            <Button
              variant="outlined"
              onClick={() => salaryQuery.refetch()}
              disabled={salaryQuery.isFetching}
            >
              {t('MY_SALARY.RETRY')}
            </Button>
          </div>
        )}

        {!failed && (
          <div className="sal-stats">
            {stats.map((stat) => (
              <div
                key={stat.key}
                className={`sal-stat sal-stat--${stat.tone}${
                  stat.highlight ? ' sal-stat--highlight' : ''
                }`}
              >
                <span className="sal-stat__icon" aria-hidden="true">
                  {stat.icon}
                </span>
                <div className="sal-stat__body">
                  {loading ? (
                    <Skeleton width={90} height={40} />
                  ) : (
                    <span className="sal-stat__value">{stat.value}</span>
                  )}
                  <span className="sal-stat__label">{stat.label}</span>
                </div>
              </div>
            ))}
          </div>
        )}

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
        {!loading &&
          !failed &&
          (report.deductions.length > 0 || report.paid) && (
            <section className="sal-card sal-pay">
              <header className="sal-card__header">
                <h2>{t('MY_SALARY.PAY.TITLE')}</h2>
                <span className="sal-card__hint">
                  {t('MY_SALARY.PAY.HINT')}
                </span>
              </header>
              {report.paid && (
                <p className="sal-pay__paid">
                  <TaskAltRounded aria-hidden="true" />
                  {t('MY_SALARY.PAY.PAID', {
                    date: parseSalaryDate(
                      report.paid.paidOn,
                    ).toLocaleDateString(locale, {
                      day: 'numeric',
                      month: 'long',
                      year: 'numeric',
                    }),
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

        {/* ---------- Breakdown by course ---------- */}
        {!failed && (
          <section className="sal-card">
            <header className="sal-card__header">
              <h2>{t('MY_SALARY.BREAKDOWN.TITLE')}</h2>
              <span className="sal-card__hint">
                {t('MY_SALARY.BREAKDOWN.HINT')}
              </span>
            </header>

            {loading && <Skeleton variant="rounded" height={160} />}
            {!loading && report.groups.length === 0 && (
              <p className="sal-empty">
                {isCurrentMonth
                  ? t('MY_SALARY.EMPTY_MTD')
                  : t('MY_SALARY.EMPTY_MONTH')}
              </p>
            )}
            {!loading && report.groups.length > 0 && (
              <div className="sal-table-wrap">
                <table className="sal-table">
                  <thead>
                    <tr>
                      <th>{t('MY_SALARY.COLS.CURRICULUM')}</th>
                      <th>{t('MY_SALARY.COLS.STAGE')}</th>
                      <th>{t('MY_SALARY.COLS.SUBJECT')}</th>
                      <th className="num">{t('MY_SALARY.COLS.SESSIONS')}</th>
                      <th className="num">{t('MY_SALARY.COLS.HOURS')}</th>
                      <th className="num">{t('MY_SALARY.COLS.RATE')}</th>
                      <th className="num">{t('MY_SALARY.COLS.AMOUNT')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {report.groups.map((group) => (
                      <tr key={group.key}>
                        <td data-label={t('MY_SALARY.COLS.CURRICULUM')}>
                          <span className="sal-chip" dir="auto">
                            {group.course.curriculum || '–'}
                          </span>
                        </td>
                        <td data-label={t('MY_SALARY.COLS.STAGE')} dir="auto">
                          {group.course.stage || '–'}
                        </td>
                        <td
                          data-label={t('MY_SALARY.COLS.SUBJECT')}
                          className="strong"
                          dir="auto"
                        >
                          {group.course.subject}
                        </td>
                        <td
                          data-label={t('MY_SALARY.COLS.SESSIONS')}
                          className="num"
                        >
                          {group.sessions}
                        </td>
                        <td
                          data-label={t('MY_SALARY.COLS.HOURS')}
                          className="num"
                        >
                          {formatHours(group.hours)}
                        </td>
                        <td
                          data-label={t('MY_SALARY.COLS.RATE')}
                          className="num"
                        >
                          {group.rate === null ? (
                            <span className="sal-missing">
                              {t('MY_SALARY.NO_RATE')}
                            </span>
                          ) : (
                            t('MY_SALARY.PER_HOUR', { amount: egp(group.rate) })
                          )}
                        </td>
                        <td
                          data-label={t('MY_SALARY.COLS.AMOUNT')}
                          className="num strong"
                        >
                          {group.rate === null ? '–' : egp(group.amount)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr>
                      <td colSpan={3}>{t('MY_SALARY.TOTAL')}</td>
                      <td className="num">{report.sessions}</td>
                      <td className="num">{formatHours(report.hours)}</td>
                      <td className="num" />
                      <td className="num">{egp(report.amount)}</td>
                    </tr>
                  </tfoot>
                </table>
              </div>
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
        )}

        {/* ---------- Session details ---------- */}
        {!loading && report.lines.length > 0 && (
          <section className="sal-card">
            <header className="sal-card__header">
              <h2>{t('MY_SALARY.SESSIONS.TITLE')}</h2>
              <span className="sal-card__hint">
                {t('MY_SALARY.SESSIONS.HINT', { count: report.sessions })}
              </span>
            </header>
            <ul className="sal-lines">
              {report.lines.map((line) => {
                const name = line.student_name || '';
                // Paid although cancelled: the family cancelled late
                const lateCancel = lateCancelChip(line);
                // Free trial / student missed (or both)
                const kindChip = sessionKindChip(line);
                const initials = name
                  .split(' ')
                  .filter(Boolean)
                  .slice(0, 2)
                  .map((part) => part[0])
                  .join('')
                  .toUpperCase();
                return (
                  <li key={line.session_id} className="sal-line">
                    <span className="sal-line__date">
                      <strong>{formatDate(line.start_time)}</strong>
                      <span>{formatTime(line.start_time)}</span>
                    </span>
                    <span className="sal-line__who">
                      <Avatar alt={name}>{initials}</Avatar>
                      <span>
                        <strong>{name}</strong>
                        <span dir="auto">{line.course}</span>
                        {kindChip && (
                          <span
                            className={`sal-chip sal-chip--missed${
                              line.status === 'missed' ? '' : ' sal-chip--trial'
                            }`}
                          >
                            {t(kindChip)}
                          </span>
                        )}
                        {lateCancel && (
                          <span className="sal-chip sal-chip--missed">
                            {lateCancel.hours === null
                              ? t(lateCancel.key)
                              : t(lateCancel.key, {
                                  hours: formatHours(lateCancel.hours),
                                })}
                          </span>
                        )}
                      </span>
                    </span>
                    <span className="sal-line__calc">
                      {t('MY_SALARY.LINE_CALC', {
                        hours: formatHours(line.hours),
                        rate: line.rate === null ? '?' : egp(line.rate),
                      })}
                    </span>
                    <strong className="sal-line__amount">
                      {line.rate === null ? (
                        <Tooltip title={t('MY_SALARY.NO_RATE')}>
                          <span>–</span>
                        </Tooltip>
                      ) : (
                        egp(line.amount)
                      )}
                    </strong>
                  </li>
                );
              })}
            </ul>
          </section>
        )}

        <p className="sal-note">
          <InfoOutlined aria-hidden="true" />
          {t('MY_SALARY.NOTE')}
        </p>
      </div>
    </div>
  );
};

export default MySalary;
