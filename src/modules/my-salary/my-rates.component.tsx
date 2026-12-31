import type { FC } from 'react';
import { useTranslation } from 'react-i18next';

import { useRtlClass } from '../../assets/utils/utils';
import RatesTab from './rates-tab.component';
import { salaryMoney } from './my-salary.utils';

import './my-salary.styles.scss';

/** What the tutor is paid for each course, and the raises behind it */
const MyRates: FC = () => {
  const { t, i18n } = useTranslation();
  const rtlClass = useRtlClass();
  const locale = `${i18n.language}-u-nu-latn`;

  return (
    <div className={`my-salary ${rtlClass}`}>
      <div className="container sal-container">
        <header className="sal-header">
          <div>
            <h1 className="sal-header__title">
              {t('MY_SALARY.RATES.PAGE_TITLE')}
            </h1>
            <p className="sal-header__subtitle">
              {t('MY_SALARY.RATES.PAGE_SUBTITLE')}
            </p>
          </div>
        </header>
        <RatesTab
          locale={locale}
          egp={(value) => salaryMoney(value, locale)}
          heading={false}
        />
      </div>
    </div>
  );
};

export default MyRates;
