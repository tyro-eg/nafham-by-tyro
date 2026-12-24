import type { FC } from 'react';
import { useTranslation } from 'react-i18next';

/** On a rate below the current one; the current rate needs no label */
const OldRate: FC = () => {
  const { t } = useTranslation();
  return <span className="sal-old">{t('MY_SALARY.OLD_RATE')}</span>;
};

export default OldRate;
