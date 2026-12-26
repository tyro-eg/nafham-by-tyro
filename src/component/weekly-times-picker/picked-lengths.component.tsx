import { FC } from 'react';
import { useTranslation } from 'react-i18next';
import { IconButton } from '@mui/material';
import { AddRounded, RemoveRounded } from '@mui/icons-material';

import {
  LENGTH_STEP,
  changeLength,
  inWeekOrder,
  longestOf,
  openingKey,
  openingRangeLabel,
  weeklyHoursPicked,
  type TutorOpening,
} from '../../modules/buy/pick-times';

import './picked-lengths.styles.scss';

interface PickedLengthsProps {
  /** The tutor's open weekly times, for how long each can be */
  openings: TutorOpening[];
  picked: TutorOpening[];
  onChange: (picked: TutorOpening[]) => void;
  takenText?: (opening: TutorOpening) => string | null;
}

/**
 * The weekly times picked, each with its length: minus and plus take half an
 * hour off or add one, as far as the tutor stays open, the hours last and no
 * other lesson starts.
 */
const PickedLengths: FC<PickedLengthsProps> = ({
  openings,
  picked,
  onChange,
  takenText,
}) => {
  const { t, i18n } = useTranslation();
  const locale = `${i18n.language}-u-nu-latn`;

  if (picked.length === 0) return null;

  const lengthOf = (minutes: number) =>
    minutes < 60
      ? t('SESSION_CHANGES.SET_TIMES.LENGTH_MINUTES', { minutes })
      : t('SESSION_CHANGES.SET_TIMES.LENGTH_HOURS', { hours: minutes / 60 });

  /** The times after a press, or null when this one can't change so */
  const changed = (time: TutorOpening, step: number) => {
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
    <section className="picked-lengths">
      <p className="picked-lengths__title">
        {t('SESSION_CHANGES.SET_TIMES.LENGTHS')}
      </p>
      <ul className="picked-lengths__list">
        {inWeekOrder(picked).map((time) => {
          const label = openingRangeLabel(time, locale);
          const shorter = changed(time, -LENGTH_STEP);
          const longer = changed(time, LENGTH_STEP);
          return (
            <li key={openingKey(time)} className="picked-lengths__row">
              <span className="picked-lengths__time">{label}</span>
              <span className="picked-lengths__stepper">
                <IconButton
                  size="small"
                  aria-label={t('SESSION_CHANGES.SET_TIMES.SHORTER', {
                    time: label,
                  })}
                  disabled={!shorter}
                  onClick={() => shorter && onChange(shorter)}
                >
                  <RemoveRounded fontSize="small" />
                </IconButton>
                <span className="picked-lengths__length" aria-live="polite">
                  {lengthOf(time.duration_minutes)}
                </span>
                <span
                  title={
                    longer
                      ? undefined
                      : t('SESSION_CHANGES.SET_TIMES.NO_LONGER')
                  }
                >
                  <IconButton
                    size="small"
                    aria-label={t('SESSION_CHANGES.SET_TIMES.LONGER', {
                      time: label,
                    })}
                    disabled={!longer}
                    onClick={() => longer && onChange(longer)}
                  >
                    <AddRounded fontSize="small" />
                  </IconButton>
                </span>
              </span>
            </li>
          );
        })}
      </ul>
      <p className="picked-lengths__total">
        {t('SESSION_CHANGES.SET_TIMES.TOTAL', {
          length: lengthOf(weeklyHoursPicked(picked) * 60),
        })}
      </p>
    </section>
  );
};

export default PickedLengths;
