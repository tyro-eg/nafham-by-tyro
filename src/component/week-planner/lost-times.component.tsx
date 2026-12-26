import { FC } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert } from '@mui/material';

import {
  openingRangeLabel,
  type TutorOpening,
} from '../../modules/buy/pick-times';

/** The picked times someone else took while the window was open */
const LostTimes: FC<{ lost: TutorOpening[] }> = ({ lost }) => {
  const { t, i18n } = useTranslation();
  if (lost.length === 0) return null;
  const locale = `${i18n.language}-u-nu-latn`;
  return (
    <Alert severity="warning">
      {t('SESSION_CHANGES.SET_TIMES.LOST', {
        times: lost.map((time) => openingRangeLabel(time, locale)).join(' · '),
      })}
    </Alert>
  );
};

export default LostTimes;
