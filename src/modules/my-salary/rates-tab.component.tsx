import type { FC } from 'react';
import { useTranslation } from 'react-i18next';
import { Skeleton } from '@mui/material';
import {
  InfoOutlined,
  ScheduleRounded,
  TrendingUpRounded,
} from '@mui/icons-material';

import { useMyRates } from '../../hooks/useMySalary';
import LoadError from './load-error.component';
import { parseSalaryDate } from './my-salary.utils';
import { raisePercent, type MyRate, type RaiseAppliesTo } from './rates.utils';

interface RatesTabProps {
  locale: string;
  egp: (value: number) => string;
  /** Off where the page's own title already says it */
  heading?: boolean;
}

/** What each course pays an hour: the current rate, the one before, and since when */
const RatesTab: FC<RatesTabProps> = ({ locale, egp, heading = true }) => {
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
  // Without a raise its three columns would only hold dashes
  const hasRaise = rates.some((rate) => rate.old_rate !== null);

  /** One raise in a sentence: how much, when and for whom */
  const raiseText = (
    key: string,
    amount: number,
    date: string,
    who: RaiseAppliesTo,
  ) =>
    t(`MY_SALARY.RATES.${key}`, {
      amount: egp(amount),
      date: day(date),
      who: t(`MY_SALARY.RATES.WHO.${who}`),
    });

  const currentRate = (rate: MyRate) => {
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
      {heading && (
        <header className="sal-card__header">
          <h2>{label('TITLE')}</h2>
          <span className="sal-card__hint">{label('HINT')}</span>
        </header>
      )}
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
                {hasRaise && <th className="num">{label('OLD')}</th>}
                <th className="num">{label('CURRENT')}</th>
                {hasRaise && <th>{label('FROM')}</th>}
                {hasRaise && <th>{label('APPLIES_TO')}</th>}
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
                        {raiseText(
                          'UPCOMING',
                          rate.upcoming.rate,
                          rate.upcoming.from,
                          rate.upcoming.applies_to,
                        )}
                      </span>
                    )}
                    {rate.group_old_rate &&
                      rate.group_raised_on &&
                      rate.group_applies_to && (
                        <span className="sal-upcoming">
                          <TrendingUpRounded aria-hidden="true" />
                          {raiseText(
                            'GROUP_RAISED',
                            rate.group_old_rate,
                            rate.group_raised_on,
                            rate.group_applies_to,
                          )}
                        </span>
                      )}
                    {rate.group_upcoming && (
                      <span className="sal-upcoming">
                        <ScheduleRounded aria-hidden="true" />
                        {raiseText(
                          'GROUP_UPCOMING',
                          rate.group_upcoming.rate,
                          rate.group_upcoming.from,
                          rate.group_upcoming.applies_to,
                        )}
                      </span>
                    )}
                  </th>
                  {hasRaise && (
                    <td
                      data-label={label('OLD')}
                      className={rate.old_rate === null ? 'num none' : 'num'}
                    >
                      {rate.old_rate === null ? '–' : egp(rate.old_rate)}
                    </td>
                  )}
                  <td data-label={label('CURRENT')} className="num">
                    {currentRate(rate)}
                  </td>
                  {hasRaise && (
                    <td
                      data-label={label('FROM')}
                      className={rate.raised_on ? undefined : 'none'}
                    >
                      {rate.raised_on ? day(rate.raised_on) : '–'}
                    </td>
                  )}
                  {hasRaise && (
                    <td
                      data-label={label('APPLIES_TO')}
                      className={rate.applies_to ? 'wrap' : 'none'}
                    >
                      {rate.applies_to
                        ? t(`MY_SALARY.RATES.WHO.${rate.applies_to}`)
                        : '–'}
                    </td>
                  )}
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
