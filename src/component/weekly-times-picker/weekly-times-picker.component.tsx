import { FC, useMemo } from 'react';
import { useTranslation } from 'react-i18next';

import {
  canPick,
  groupOpeningsByDay,
  isPicked,
  openingKey,
  togglePick,
  type TutorOpening,
} from '../../modules/buy/pick-times';
import PickedLengths from './picked-lengths.component';
import { clockZone, onClock } from '../../lib/clock';
import { formatTime } from '../../lib/format-instant';
import { zoneShortName } from '../../lib/clock-names';

/** The buy wizard's chips, or the "set weekly times" window's */
type Look = 'wizard' | 'modal';

const LOOKS: Record<
  Look,
  {
    days: string;
    day: string;
    dayName: string;
    times: string;
    time: string;
    /** The wizard wraps the time in its own span */
    timeLabel?: string;
  }
> = {
  wizard: {
    days: 'buy-times',
    day: 'trial-choice buy-times__day',
    dayName: 'trial-choice__label',
    times: 'trial__times',
    time: 'trial-choice__item',
    timeLabel: 'trial-choice__name',
  },
  modal: {
    days: 'weekly-modal__days',
    day: 'weekly-modal__day',
    dayName: 'weekly-modal__day-name',
    times: 'weekly-modal__day-times',
    time: 'weekly-modal__time',
  },
};

interface WeeklyTimesPickerProps {
  /** The tutor's open weekly times, each with its next start */
  openings: TutorOpening[];
  picked: TutorOpening[];
  /** How many to pick: one replaces another when it is 1 */
  required: number;
  onChange: (picked: TutorOpening[]) => void;
  look: Look;
  /** Why a time can't be picked (the child is busy then), listed under its day */
  takenText?: (opening: TutorOpening) => string | null;
}

/**
 * A tutor's open weekly times grouped by day in the viewer's time zone, the
 * soonest day first. A tap picks or drops a time; a time that would run
 * into one already picked, or one past the count, is disabled. The picked
 * times are listed under the days, each to make longer or shorter. Used when
 * buying a course and when setting a package's first weekly times.
 */
const WeeklyTimesPicker: FC<WeeklyTimesPickerProps> = ({
  openings,
  picked,
  required,
  onChange,
  look,
  takenText,
}) => {
  const { t, i18n } = useTranslation();
  const locale = `${i18n.language}-u-nu-latn`;
  const days = useMemo(() => groupOpeningsByDay(openings), [openings]);
  const css = LOOKS[look];
  // "6:00 PM UAE": whose time each one is, as the box above says
  const place = zoneShortName(clockZone(), i18n.language);
  const DayName = look === 'wizard' ? 'p' : 'span';

  if (days.length === 0) return null;

  const dayName = (iso: string) =>
    new Date(iso).toLocaleDateString(locale, onClock({ weekday: 'long' }));
  const timeOf = (iso: string) => formatTime(iso, locale);

  const list = (
    <div className={css.days}>
      {days.map((day) => {
        // Times taken for the same reason share one line under the day
        const reasons = new Map<string, string[]>();
        day.openings.forEach((opening) => {
          const why = isPicked(picked, opening)
            ? null
            : (takenText?.(opening) ?? null);
          if (why)
            reasons.set(why, [
              ...(reasons.get(why) ?? []),
              timeOf(opening.next_start),
            ]);
        });
        return (
          <div key={day.weekday} className={css.day}>
            <DayName className={css.dayName}>
              {dayName(day.openings[0].next_start)}
            </DayName>
            <div className={css.times}>
              {day.openings.map((opening) => {
                const selected = isPicked(picked, opening);
                const taken = selected ? null : (takenText?.(opening) ?? null);
                const blocked = !!taken || !canPick(picked, opening, required);
                const time = timeOf(opening.next_start);
                const someWeeks =
                  (opening.open_weeks ?? 0) < (opening.published_weeks ?? 0);
                const weeks = someWeeks
                  ? t('SESSION_CHANGES.WEEKLY.OPEN_WEEKS', {
                      open: opening.open_weeks,
                      total: opening.published_weeks,
                    })
                  : undefined;
                return (
                  <button
                    key={openingKey(opening)}
                    type="button"
                    className={`${css.time}${selected ? ' is-selected' : ''}${taken ? ' is-taken' : ''}`}
                    aria-pressed={selected}
                    disabled={blocked}
                    title={taken ?? (blocked ? t('BUY.TIMES.BLOCKED') : weeks)}
                    onClick={() =>
                      onChange(togglePick(picked, opening, required))
                    }
                  >
                    {css.timeLabel ? (
                      <span className={css.timeLabel}>{time}</span>
                    ) : (
                      time
                    )}{' '}
                    <small className="weekly-times__place">{place}</small>
                    {someWeeks && (
                      <span className="weekly-modal__weeks" aria-label={weeks}>
                        {opening.open_weeks}/{opening.published_weeks}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
            {reasons.size > 0 && (
              <ul className="weekly-times__taken">
                {[...reasons].map(([why, times]) => (
                  <li key={why}>
                    <strong>{times.join(', ')}</strong>: {why}
                  </li>
                ))}
              </ul>
            )}
          </div>
        );
      })}
    </div>
  );

  return (
    <>
      {list}
      <PickedLengths
        openings={openings}
        picked={picked}
        onChange={onChange}
        takenText={takenText}
      />
    </>
  );
};

export default WeeklyTimesPicker;
