import { FC } from 'react';
import { useTranslation } from 'react-i18next';

import {
  LENGTH_STEP,
  changeLength,
  lengthLabel,
  longestOf,
  openingKey,
  openingRangeLabel,
  type TutorOpening,
} from '../../modules/buy/pick-times';

import Stepper from './stepper.component';

interface LengthStepperProps {
  /** The picked time whose length this changes */
  time: TutorOpening;
  /** The tutor's open weekly times, for how long it can be */
  openings: TutorOpening[];
  picked: TutorOpening[];
  onChange: (picked: TutorOpening[]) => void;
  takenText?: (opening: TutorOpening) => string | null;
}

/**
 * Minus and plus for one picked time: half an hour off or on, as far as the
 * tutor stays open, the hours last and no other lesson starts.
 */
const LengthStepper: FC<LengthStepperProps> = ({
  time,
  openings,
  picked,
  onChange,
  takenText,
}) => {
  const { t, i18n } = useTranslation();
  const label = openingRangeLabel(time, `${i18n.language}-u-nu-latn`);

  /** The times after a press, or null when this one can't change so */
  const changed = (step: number) => {
    // As the tutor is open now, not when the time was picked
    const opening = openings.find(
      (item) => openingKey(item) === openingKey(time),
    );
    const next = changeLength(picked, time, step, longestOf(opening ?? time));
    if (!next || step < 0) return next;
    const longer = { ...time, duration_minutes: time.duration_minutes + step };
    return takenText?.(longer) ? null : next;
  };

  return (
    <Stepper
      shorter={{
        label: t('SESSION_CHANGES.SET_TIMES.SHORTER', { time: label }),
        next: changed(-LENGTH_STEP),
      }}
      longer={{
        label: t('SESSION_CHANGES.SET_TIMES.LONGER', { time: label }),
        next: changed(LENGTH_STEP),
        why: t('SESSION_CHANGES.SET_TIMES.NO_LONGER'),
      }}
      onChange={onChange}
    >
      {lengthLabel(time.duration_minutes, t)}
    </Stepper>
  );
};

export default LengthStepper;
