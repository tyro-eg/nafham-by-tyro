import { FC, Fragment, type CSSProperties } from 'react';
import { useTranslation } from 'react-i18next';
import {
  CheckRounded,
  LightModeRounded,
  NightsStayRounded,
  WbTwilightRounded,
} from '@mui/icons-material';

import { isPicked, type TutorOpening } from '../../modules/buy/pick-times';
import { usePlannerLabels } from './use-planner-labels';
import {
  isInside,
  plannerDays,
  startOf,
  startTimes,
  weekdayOf,
} from './week-planner.utils';

const PART_ICONS = {
  MORNING: WbTwilightRounded,
  AFTERNOON: LightModeRounded,
  EVENING: NightsStayRounded,
};

interface PlannerGridProps {
  openings: TutorOpening[];
  picked: TutorOpening[];
  /** The most times are picked: a day can change, not be added */
  full: boolean;
  takenText?: (opening: TutorOpening) => string | null;
  onDay: (weekday: number) => void;
  onTime: (opening: TutorOpening) => void;
}

/**
 * The week side by side: a column a day with a tick on top, the same time on
 * one line, a picked lesson as one block. Under it, why times are crossed
 * out and which days have nothing open.
 */
const PlannerGrid: FC<PlannerGridProps> = ({
  openings,
  picked,
  full,
  takenText,
  onDay,
  onTime,
}) => {
  const { t } = useTranslation();
  const { dayName, timeOf, shortTime } = usePlannerLabels();
  const week = plannerDays(openings);
  const open = week.filter((day) => day.openings.length > 0);
  const closed = week.filter((day) => day.openings.length === 0);
  const pickedDays = new Set(picked.map(weekdayOf));
  const cells = new Map(
    openings.map((item) => [`${weekdayOf(item)}-${startOf(item)}`, item]),
  );

  // Times taken for the same reason share one line
  const reasons = new Map<string, string[]>();
  openings.forEach((opening) => {
    const why = takenText?.(opening);
    if (!why) return;
    const when = `${dayName(opening.next_start, 'short')} ${timeOf(opening.next_start)}`;
    reasons.set(why, [...(reasons.get(why) ?? []), when]);
  });

  const timeCell = (weekday: number, minutes: number, joined: boolean) => {
    const opening = cells.get(`${weekday}-${minutes}`);
    if (!opening)
      return <span key={weekday} className="week-planner__none" aria-hidden />;
    const selected = isPicked(picked, opening);
    const taken = selected ? null : takenText?.(opening);
    const inside = !selected && isInside(picked, opening);
    const state = [
      selected && 'is-selected',
      inside && 'is-inside',
      inside && joined && 'is-joined',
      taken && 'is-taken',
    ].filter(Boolean);
    return (
      <button
        key={weekday}
        type="button"
        className={['week-planner__time', ...state].join(' ')}
        aria-pressed={selected}
        aria-label={`${dayName(opening.next_start, 'long')} ${timeOf(opening.next_start)}`}
        title={taken ?? undefined}
        disabled={!!taken || (full && !pickedDays.has(weekday))}
        onClick={() => onTime(opening)}
      >
        {shortTime(opening.next_start)}
      </button>
    );
  };

  const columns = { '--planner-days': open.length } as CSSProperties;

  return (
    <>
      <div className="week-planner__grid" style={columns}>
        {open.map((day) => {
          const on = pickedDays.has(day.weekday);
          const none = day.openings.every((item) => takenText?.(item));
          return (
            <button
              key={day.weekday}
              type="button"
              className={`week-planner__day${on ? ' is-selected' : ''}`}
              aria-pressed={on}
              aria-label={dayName(day.sample, 'long')}
              disabled={!on && (none || full)}
              onClick={() => onDay(day.weekday)}
            >
              <CheckRounded aria-hidden="true" />
              {dayName(day.sample, 'short')}
            </button>
          );
        })}
        {startTimes(
          openings,
          open.map((day) => day.weekday),
        ).map(({ part, starts }) => {
          const Icon = PART_ICONS[part];
          return (
            <Fragment key={part}>
              <span className="week-planner__part">
                <Icon aria-hidden="true" />
                {t(`SESSION_CHANGES.SET_TIMES.${part}`)}
              </span>
              {starts.map(({ minutes }, row) =>
                // On the first line the part's name is above, not a time
                open.map((day) => timeCell(day.weekday, minutes, row > 0)),
              )}
            </Fragment>
          );
        })}
      </div>

      {(closed.length > 0 || reasons.size > 0) && (
        <div className="week-planner__legend">
          {[...reasons].map(([why, times]) => (
            <span key={why}>
              <s>{times.join(', ')}</s>: {why}
            </span>
          ))}
          {closed.length > 0 && (
            <span>
              {t('SESSION_CHANGES.SET_TIMES.DAYS_CLOSED', {
                days: closed
                  .map((day) => dayName(day.sample, 'long'))
                  .join(', '),
              })}
            </span>
          )}
        </div>
      )}
    </>
  );
};

export default PlannerGrid;
