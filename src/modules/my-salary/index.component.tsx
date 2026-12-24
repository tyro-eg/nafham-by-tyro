import { FC, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { IconButton } from '@mui/material';
import { ChevronLeftRounded, ChevronRightRounded } from '@mui/icons-material';

import LineTabs from '../../component/line-tabs/line-tabs.component';
import { useRtlClass } from '../../assets/utils/utils';
import RatesTab from './rates-tab.component';
import SalaryTab from './salary-tab.component';
import { monthKey, salaryMoney, SALARY_CURRENCY } from './my-salary.utils';

import './my-salary.styles.scss';

type Tab = 'salary' | 'rates';

/** The tutor's pay: a month at a time, and the rates behind it */
const MySalary: FC = () => {
  const { t, i18n } = useTranslation();
  const rtlClass = useRtlClass();
  const locale = `${i18n.language}-u-nu-latn`;
  const [params, setParams] = useSearchParams();
  const tab: Tab = params.get('tab') === 'rates' ? 'rates' : 'salary';

  const now = useMemo(() => new Date(), []);
  // 0 = this month, -1 = last month, ...
  const [offset, setOffset] = useState(0);
  const isCurrentMonth = offset === 0;
  const monthLabel = new Date(
    now.getFullYear(),
    now.getMonth() + offset,
    1,
  ).toLocaleDateString(locale, { month: 'long', year: 'numeric' });

  const egp = (value: number, decimals = 2) =>
    salaryMoney(value, locale, SALARY_CURRENCY, decimals);

  const tabs = useMemo(
    () => [
      { key: 'salary' as const, label: t('MY_SALARY.TABS.SALARY') },
      { key: 'rates' as const, label: t('MY_SALARY.TABS.RATES') },
    ],
    [t],
  );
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
          {tab === 'salary' && (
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
          )}
        </header>

        <div className="sal-tabs">
          <LineTabs
            tabs={tabs}
            value={tab}
            label={t('MY_SALARY.TITLE')}
            onChange={(key) =>
              setParams(key === 'rates' ? { tab: key } : {}, { replace: true })
            }
          />
        </div>

        {tab === 'salary' ? (
          <SalaryTab
            month={monthKey(now, offset)}
            isCurrentMonth={isCurrentMonth}
            locale={locale}
            egp={egp}
          />
        ) : (
          <RatesTab locale={locale} egp={egp} />
        )}
      </div>
    </div>
  );
};

export default MySalary;
