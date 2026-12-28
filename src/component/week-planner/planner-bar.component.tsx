import { FC } from 'react';
import { useTranslation } from 'react-i18next';
import { AutoAwesomeRounded, EventRepeatRounded } from '@mui/icons-material';

import {
  LENGTH_STEP,
  lengthLabel,
  weeklyHoursPicked,
  type TutorOpening,
} from '../../modules/buy/pick-times';
import Stepper from '../weekly-times-picker/stepper.component';
import { usePlannerLabels } from './use-planner-labels';
import {
  commonLength,
  lengthForAll,
  moveAll,
  sharedLength,
  sharedStart,
  startTimes,
  weekdayOf,
} from './week-planner.utils';

interface QuickStartProps {
  /** The numbers of days to offer */
  counts: number[];
  onPick: (count: number) => void;
  /** How long each lesson will be, and the longest it can be */
  length: number;
  longest: number;
  onLength: (minutes: number) => void;
}

/** Before a pick: how long a lesson is, and so many days a week, filled in
 * with one press */
export const QuickStart: FC<QuickStartProps> = ({
  counts,
  onPick,
  length,
  longest,
  onLength,
}) => {
  const { t } = useTranslation();
  return (
    <div className="week-planner__bar">
      {counts.length > 0 && (
        <>
          <AutoAwesomeRounded aria-hidden="true" />
          <span className="week-planner__bar-text">
            <strong>{t('SESSION_CHANGES.SET_TIMES.QUICK')}</strong>
            {t('SESSION_CHANGES.SET_TIMES.QUICK_TEXT')}
          </span>
          <span className="week-planner__quick">
            {counts.map((count) => (
              <button key={count} type="button" onClick={() => onPick(count)}>
                {t('SESSION_CHANGES.SET_TIMES.QUICK_DAYS', { count })}
              </button>
            ))}
          </span>
        </>
      )}
      <span className="week-planner__length">
        {t('SESSION_CHANGES.SET_TIMES.LENGTH')}
        <Stepper
          shorter={{
            label: t('SESSION_CHANGES.SET_TIMES.ALL_SHORTER'),
            next: length > LENGTH_STEP ? length - LENGTH_STEP : null,
          }}
          longer={{
            label: t('SESSION_CHANGES.SET_TIMES.ALL_LONGER'),
            next: length < longest ? length + LENGTH_STEP : null,
            why: t('SESSION_CHANGES.SET_TIMES.NO_LONGER'),
          }}
          onChange={onLength}
        >
          {lengthLabel(length, t)}
        </Stepper>
      </span>
    </div>
  );
};

interface ForAllDaysProps {
  /** The open times the child is free at */
  free: TutorOpening[];
  picked: TutorOpening[];
  onChange: (picked: TutorOpening[]) => void;
}

/** After a pick: one time, and one length, for every picked day */
export const ForAllDays: FC<ForAllDaysProps> = ({ free, picked, onChange }) => {
  const { t } = useTranslation();
  const { timeOf } = usePlannerLabels();
  const start = sharedStart(free, picked);
  const shared = sharedLength(free, picked);
  const length = commonLength(picked);
  const longer = lengthForAll(free, picked, length + LENGTH_STEP);

  return (
    <div className="week-planner__bar">
      <EventRepeatRounded aria-hidden="true" />
      <span className="week-planner__bar-text">
        <strong>{t('SESSION_CHANGES.SET_TIMES.SAME')}</strong>
      </span>
      <select
        aria-label={t('SESSION_CHANGES.SET_TIMES.SAME_TIME')}
        value={start ?? ''}
        onChange={(event) =>
          onChange(moveAll(free, picked, Number(event.target.value)))
        }
      >
        {start === null && (
          <option value="" disabled>
            {t('SESSION_CHANGES.SET_TIMES.DIFFERENT')}
          </option>
        )}
        {startTimes(free, picked.map(weekdayOf)).map(({ part, starts }) => (
          <optgroup key={part} label={t(`SESSION_CHANGES.SET_TIMES.${part}`)}>
            {starts.map((item) => (
              <option key={item.minutes} value={item.minutes}>
                {timeOf(item.sample)}
              </option>
            ))}
          </optgroup>
        ))}
      </select>
      <Stepper
        shorter={{
          label: t('SESSION_CHANGES.SET_TIMES.ALL_SHORTER'),
          next:
            length > LENGTH_STEP
              ? lengthForAll(free, picked, length - LENGTH_STEP)
              : null,
        }}
        longer={{
          label: t('SESSION_CHANGES.SET_TIMES.ALL_LONGER'),
          next:
            weeklyHoursPicked(longer) > weeklyHoursPicked(picked)
              ? longer
              : null,
          why: t('SESSION_CHANGES.SET_TIMES.NO_LONGER'),
        }}
        onChange={onChange}
      >
        {shared === null
          ? t('SESSION_CHANGES.SET_TIMES.MIXED')
          : lengthLabel(shared, t)}
      </Stepper>
    </div>
  );
};
