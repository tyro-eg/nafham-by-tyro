import type { FC } from 'react';
import { useTranslation } from 'react-i18next';
import {
  RemoveCircleOutlineRounded,
  TaskAltRounded,
} from '@mui/icons-material';

import {
  parseSalaryDate,
  paySummary,
  type SalaryReport,
} from './my-salary.utils';

interface PayCardProps {
  report: SalaryReport;
  isCurrentMonth: boolean;
  locale: string;
  egp: (value: number) => string;
}

/** Deductions and the day the month was paid, as managers set them */
const PayCard: FC<PayCardProps> = ({ report, isCurrentMonth, locale, egp }) => {
  const { t } = useTranslation();
  const formatDate = (iso: string) =>
    new Date(iso).toLocaleDateString(locale, {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
    });

  return (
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
              <span className="sal-pay__amount">−{egp(deduction.amount)}</span>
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
  );
};

export default PayCard;
