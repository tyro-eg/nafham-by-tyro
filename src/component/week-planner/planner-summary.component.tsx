import { FC } from 'react';
import { useTranslation } from 'react-i18next';
import { IconButton } from '@mui/material';
import { CloseRounded, EventAvailableRounded } from '@mui/icons-material';

import {
  inWeekOrder,
  lengthLabel,
  openingKey,
  weeklyHoursPicked,
  type TutorOpening,
} from '../../modules/buy/pick-times';
import LengthStepper from '../weekly-times-picker/length-stepper.component';
import { usePlannerLabels } from './use-planner-labels';
import {
  commonStart,
  findOpening,
  isClosest,
  longerStops,
  startOf,
  weekdayOf,
  weeksOfHours,
} from './week-planner.utils';

interface PlannerSummaryProps {
  openings: TutorOpening[];
  /** The open times the child is free at */
  free: TutorOpening[];
  picked: TutorOpening[];
  most: number;
  onChange: (picked: TutorOpening[]) => void;
  takenText?: (opening: TutorOpening) => string | null;
  hoursLeft?: number;
}

/** "Your week": each picked time with its length, and what they add up to */
const PlannerSummary: FC<PlannerSummaryProps> = ({
  openings,
  free,
  picked,
  most,
  onChange,
  takenText,
  hoursLeft,
}) => {
  const { t } = useTranslation();
  const { dayName, timeOf, rangeOf } = usePlannerLabels();
  const start = commonStart(picked);
  const weeks = weeksOfHours(hoursLeft ?? 0, picked);

  /** Why a day is not at the time the others are, or which weeks are open */
  const noteOf = (time: TutorOpening) => {
    if (start !== null && isClosest(free, time, start)) {
      const wanted = picked.find((item) => startOf(item) === start)!;
      const busy = openings.find(
        (item) =>
          weekdayOf(item) === weekdayOf(time) && startOf(item) === start,
      );
      return t('SESSION_CHANGES.SET_TIMES.CLOSEST', {
        time: timeOf(wanted.next_start),
        why: (busy && takenText?.(busy)) ?? '',
        context: busy ? 'BUSY' : undefined,
      });
    }
    const { open_weeks: open = 0, published_weeks: total = 0 } =
      findOpening(openings, time) ?? {};
    return open < total
      ? t('SESSION_CHANGES.WEEKLY.OPEN_WEEKS', { open, total })
      : null;
  };

  const stops = longerStops(openings, picked);
  const daysOf = (times: TutorOpening[]) =>
    [...new Set(times.map((time) => dayName(time.next_start, 'short')))].join(
      ', ',
    );

  const pickRow = (time: TutorOpening) => {
    const note = noteOf(time);
    return (
      <li key={openingKey(time)} className="week-planner__pick-row">
        <span className="week-planner__pick-day">
          {dayName(time.next_start, 'short')}
        </span>
        <span className="week-planner__pick-when">{rangeOf(time)}</span>
        <IconButton
          size="small"
          className="week-planner__remove"
          aria-label={t('SESSION_CHANGES.SET_TIMES.REMOVE', {
            time: `${dayName(time.next_start, 'long')} ${rangeOf(time)}`,
          })}
          onClick={() => onChange(picked.filter((item) => item !== time))}
        >
          <CloseRounded fontSize="small" />
        </IconButton>
        <LengthStepper
          time={time}
          openings={openings}
          picked={picked}
          onChange={onChange}
          takenText={takenText}
        />
        {note && <span className="week-planner__note">{note}</span>}
      </li>
    );
  };

  return (
    <div className="week-planner__week">
      <header className="week-planner__week-head">
        <strong>{t('SESSION_CHANGES.SET_TIMES.YOUR_WEEK')}</strong>
        <span>
          {picked.length}/{most}
        </span>
      </header>
      {picked.length === 0 ? (
        <p className="week-planner__empty">
          <EventAvailableRounded aria-hidden="true" />
          {t('SESSION_CHANGES.SET_TIMES.EMPTY', { max: most })}
        </p>
      ) : (
        <>
          <ul className="week-planner__picks">
            {inWeekOrder(picked).map(pickRow)}
          </ul>
          {stops.size > 0 && (
            <div className="week-planner__stops">
              {[...stops].map(([why, times]) => (
                <span key={why}>
                  {t(`SESSION_CHANGES.SET_TIMES.STOP_${why.toUpperCase()}`, {
                    days: daysOf(times),
                  })}
                </span>
              ))}
            </div>
          )}
          <footer className="week-planner__total">
            <strong>
              {t('SESSION_CHANGES.SET_TIMES.TOTAL', {
                length: lengthLabel(weeklyHoursPicked(picked) * 60, t),
              })}
            </strong>
            {weeks !== null && (
              <span>
                {t('SESSION_CHANGES.SET_TIMES.LASTS', { count: weeks })}
              </span>
            )}
          </footer>
        </>
      )}
    </div>
  );
};

export default PlannerSummary;
