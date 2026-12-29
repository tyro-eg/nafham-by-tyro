import { FC, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Skeleton } from '@mui/material';

import { formatHours } from '../dashboard/dashboard.utils';
import type { SalaryReport } from './my-salary.utils';
import { splitTotals } from './students.utils';

interface ReceiptProps {
  report: SalaryReport;
  /** How many students the month was earned with */
  students: number;
  isCurrentMonth: boolean;
  loading: boolean;
  egp: (value: number, decimals?: number) => string;
}

/** The month at a glance: the total, and lessons and free trials apart */
const Receipt: FC<ReceiptProps> = ({
  report,
  students,
  isCurrentMonth,
  loading,
  egp,
}) => {
  const { t } = useTranslation();
  const split = useMemo(() => splitTotals(report.lines), [report.lines]);

  return (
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
            <dd>{egp(split.sessionAmount)}</dd>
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
                ? egp(report.pricedAmount / report.pricedHours, 0)
                : '–'}
            </dd>
            <dd className="muted">
              {t('MY_SALARY.STUDENTS_TOTAL', { count: students })}
            </dd>
          </div>
        </dl>
      )}
    </section>
  );
};

export default Receipt;
