import type { FC } from 'react';
import { useTranslation } from 'react-i18next';
import { Skeleton } from '@mui/material';
import { InfoOutlined, ScheduleRounded } from '@mui/icons-material';

import { useMyRates } from '../../hooks/useMySalary';
import LoadError from './load-error.component';
import { parseSalaryDate } from './my-salary.utils';
import { raisePercent, type MyRate } from './rates.utils';

interface RatesTabProps {
  locale: string;
  egp: (value: number) => string;
}

/** What each course pays an hour: the old rate, the new one, and since when */
const RatesTab: FC<RatesTabProps> = ({ locale, egp }) => {
  const { t } = useTranslation();
  const query = useMyRates();
  const rates = query.data ?? [];
  const label = (column: string) => t(`MY_SALARY.RATES.${column}`);
  const day = (iso: string) =>
    parseSalaryDate(iso).toLocaleDateString(locale, {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  const hasGroup = rates.some((rate) => rate.group_rate !== null);

  const newRate = (rate: MyRate) => {
    if (rate.rate === null) return '–';
    return (
      <span className="sal-rate">
        {rate.old_rate !== null && (
          <span className="sal-up" dir="ltr">
            +{raisePercent(rate.old_rate, rate.rate)}%
          </span>
        )}
        <span className="strong">{egp(rate.rate)}</span>
      </span>
    );
  };

  if (query.isError && !query.data) {
    return (
      <LoadError
        onRetry={() => void query.refetch()}
        retrying={query.isFetching}
      />
    );
  }

  return (
    <section className="sal-card">
      <header className="sal-card__header">
        <h2>{label('TITLE')}</h2>
        <span className="sal-card__hint">{label('HINT')}</span>
      </header>
      {query.isLoading && <Skeleton variant="rounded" height={200} />}
      {query.data && rates.length === 0 && (
        <p className="sal-empty">{label('EMPTY')}</p>
      )}
      {rates.length > 0 && (
        <div className="sal-table-wrap">
          <table className="sal-table">
            <thead>
              <tr>
                <th>{label('COURSE')}</th>
                <th className="num">{label('OLD')}</th>
                <th className="num">{label('NEW')}</th>
                <th>{label('FROM')}</th>
                <th>{label('APPLIES_TO')}</th>
                {hasGroup && <th className="num">{label('GROUP')}</th>}
              </tr>
            </thead>
            <tbody>
              {rates.map((rate) => (
                <tr key={rate.key}>
                  <th scope="row" className="wrap">
                    <bdi className="strong">{rate.subject}</bdi>
                    <span className="sal-table__sub">
                      <bdi>
                        {[rate.curriculum, rate.grades]
                          .filter(Boolean)
                          .join(' · ')}
                      </bdi>
                    </span>
                    {rate.upcoming && (
                      <span className="sal-upcoming">
                        <ScheduleRounded aria-hidden="true" />
                        {t('MY_SALARY.RATES.UPCOMING', {
                          amount: egp(rate.upcoming.rate),
                          date: day(rate.upcoming.from),
                          who: t(
                            `MY_SALARY.RATES.WHO.${rate.upcoming.applies_to}`,
                          ),
                        })}
                      </span>
                    )}
                  </th>
                  <td
                    data-label={label('OLD')}
                    className={rate.old_rate === null ? 'num none' : 'num'}
                  >
                    {rate.old_rate === null ? '–' : egp(rate.old_rate)}
                  </td>
                  <td data-label={label('NEW')} className="num">
                    {newRate(rate)}
                  </td>
                  <td data-label={label('FROM')}>
                    {rate.raised_on ? (
                      day(rate.raised_on)
                    ) : (
                      <span className="muted">{t('MY_SALARY.TIER.NONE')}</span>
                    )}
                  </td>
                  <td
                    data-label={label('APPLIES_TO')}
                    className={rate.applies_to ? 'wrap' : 'none'}
                  >
                    {rate.applies_to
                      ? t(`MY_SALARY.RATES.WHO.${rate.applies_to}`)
                      : '–'}
                  </td>
                  {hasGroup && (
                    <td
                      data-label={label('GROUP')}
                      className={rate.group_rate === null ? 'num none' : 'num'}
                    >
                      {rate.group_rate === null
                        ? '–'
                        : t(
                            rate.group_rate_per === 'student'
                              ? 'MY_SALARY.RATES.PER_STUDENT'
                              : 'MY_SALARY.RATES.PER_GROUP',
                            { amount: egp(rate.group_rate) },
                          )}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="sal-note">
        <InfoOutlined aria-hidden="true" />
        {label('NOTE')}
      </p>
    </section>
  );
};

export default RatesTab;
