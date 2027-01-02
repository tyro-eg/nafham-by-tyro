import { FC } from 'react';
import { useTranslation } from 'react-i18next';

import {
  inWeekOrder,
  lengthLabel,
  openingKey,
  openingRangeLabel,
  weeklyHoursPicked,
  type TutorOpening,
} from '../../modules/buy/pick-times';
import LengthStepper from './length-stepper.component';

import { clockName } from '../../lib/clock-names';
import './picked-lengths.styles.scss';

interface PickedLengthsProps {
  /** The tutor's open weekly times, for how long each can be */
  openings: TutorOpening[];
  picked: TutorOpening[];
  onChange: (picked: TutorOpening[]) => void;
  takenText?: (opening: TutorOpening) => string | null;
}

/** The weekly times picked, each with minus and plus for its length */
const PickedLengths: FC<PickedLengthsProps> = ({
  openings,
  picked,
  onChange,
  takenText,
}) => {
  const { t, i18n } = useTranslation();
  const locale = `${i18n.language}-u-nu-latn`;

  if (picked.length === 0) return null;

  return (
    <section className="picked-lengths">
      <p className="picked-lengths__title">
        {t('SESSION_CHANGES.SET_TIMES.LENGTHS')}
      </p>
      <ul className="picked-lengths__list">
        {inWeekOrder(picked).map((time) => (
          <li key={openingKey(time)} className="picked-lengths__row">
            <span className="picked-lengths__time">
              {openingRangeLabel(time, locale)}{' '}
              <small>{clockName(i18n.language)}</small>
            </span>
            <LengthStepper
              time={time}
              openings={openings}
              picked={picked}
              onChange={onChange}
              takenText={takenText}
            />
          </li>
        ))}
      </ul>
      <p className="picked-lengths__total">
        {t('SESSION_CHANGES.SET_TIMES.TOTAL', {
          length: lengthLabel(weeklyHoursPicked(picked) * 60, t),
        })}
      </p>
    </section>
  );
};

export default PickedLengths;
