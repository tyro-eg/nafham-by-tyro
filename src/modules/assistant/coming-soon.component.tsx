import { FC } from 'react';
import { useTranslation } from 'react-i18next';
import {
  AssignmentTurnedInRounded,
  AutoAwesomeRounded,
  InsightsRounded,
  MenuBookRounded,
} from '@mui/icons-material';

import { useRtlClass } from '../../assets/utils/utils';

import './coming-soon.styles.scss';

/** What the assistant's tab says until it opens (see lib/features) */
const AssistantComingSoon: FC = () => {
  const { t } = useTranslation();
  const rtlClass = useRtlClass();
  const points = [
    { key: 'PLANS', icon: <MenuBookRounded /> },
    { key: 'HOMEWORK', icon: <AssignmentTurnedInRounded /> },
    { key: 'INSIGHTS', icon: <InsightsRounded /> },
  ];

  return (
    <section className={`as-soon ${rtlClass}`}>
      <div className="as-soon__card">
        <span className="as-soon__icon" aria-hidden="true">
          <AutoAwesomeRounded />
        </span>
        <span className="as-soon__tag">
          {t('NAVIGATION.TUTOR.COMING_SOON')}
        </span>
        <h1 className="as-soon__title">{t('NAVIGATION.ASSISTANT')}</h1>
        <p className="as-soon__text">{t('ASSISTANT_SOON.TEXT')}</p>
        <ul className="as-soon__points">
          {points.map(({ key, icon }) => (
            <li key={key}>
              <span aria-hidden="true">{icon}</span>
              {t(`ASSISTANT_SOON.${key}`)}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
};

export default AssistantComingSoon;
