import type { FC } from 'react';
import { useTranslation } from 'react-i18next';

import type { RateTier as Tier } from './my-salary.utils';

interface RateTierProps {
  /** undefined: the backend doesn't say, so neither does this */
  tier?: Tier | null;
  group?: boolean;
  /** There is a rate, but no raise to compare it with: say so */
  explain?: boolean;
}

/** Which rate it is: old, new, or a group lesson's own */
const RateTier: FC<RateTierProps> = ({ tier, group, explain }) => {
  const { t } = useTranslation();
  if (tier) {
    return (
      <span className={`sal-tier sal-tier--${tier}`}>
        {t(`MY_SALARY.TIER.${tier === 'new' ? 'NEW' : 'OLD'}`)}
      </span>
    );
  }
  if (group) {
    return (
      <span className="sal-tier sal-tier--group">
        {t('MY_SALARY.TIER.GROUP')}
      </span>
    );
  }
  return explain && tier === null ? (
    <span className="sal-tier sal-tier--none">{t('MY_SALARY.TIER.NONE')}</span>
  ) : null;
};

export default RateTier;
