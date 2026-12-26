import {
  FC,
  Fragment,
  useMemo,
  type CSSProperties,
  type ReactNode,
} from 'react';
import { useTranslation } from 'react-i18next';
import { IconButton } from '@mui/material';
import {
  AddRounded,
  AutoAwesomeRounded,
  CheckRounded,
  CloseRounded,
  EventAvailableRounded,
  EventRepeatRounded,
  LightModeRounded,
  NightsStayRounded,
  RemoveRounded,
  WbTwilightRounded,
} from '@mui/icons-material';

import {
  LENGTH_STEP,
  inWeekOrder,
  lengthLabel,
  openingKey,
  weeklyHoursPicked,
  type TutorOpening,
} from '../../modules/buy/pick-times';
import LengthStepper from '../weekly-times-picker/length-stepper.component';
import {
  commonLength,
  commonStart,
  isInside,
  lengthForAll,
  pickForDays,
  plannerDays,
  spreadDays,
  startOf,
  startTimes,
  tapTime,
  usualStart,
  weekdayOf,
  weeksOfHours,
} from './week-planner.utils';

import './week-planner.styles.scss';

const PART_ICONS = {
  MORNING: WbTwilightRounded,
  AFTERNOON: LightModeRounded,
  EVENING: NightsStayRounded,
};
/** The quick starts: so many days a week, filled in at once */
const QUICK_DAYS = [2, 3, 5];

interface WeekPlannerProps {
  /** The tutor's open weekly times, each with its next start */
  openings: TutorOpening[];
  picked: TutorOpening[];
  /** The most times a week */
  most: number;
  onChange: (picked: TutorOpening[]) => void;
  /** Why a time can't be picked (the child is busy then) */
  takenText?: (opening: TutorOpening) => string | null;
  /** The hours left on the course, to say how long they last */
  hoursLeft?: number;
  /** Under the picked times: more to fill in, or a note */
  children?: ReactNode;
}

/**
 * Planning the lessons' week in few taps (26 Dec 2026): the whole week side
 * by side. Ticking a day fills its time in, the bar above changes the time or
 * length of every day together, and a tap in the week changes one day alone.
 * "Your week" sums it up. Times on the viewer's clock.
 */
const WeekPlanner: FC<WeekPlannerProps> = ({
  openings,
  picked,
  most,
  onChange,
  takenText,
  hoursLeft,
  children,
}) => {
  const { t, i18n } = useTranslation();
  const locale = `${i18n.language}-u-nu-latn`;
  const free = useMemo(
    () => openings.filter((opening) => !takenText?.(opening)),
    [openings, takenText],
  );
  const week = plannerDays(openings);
  const open = week.filter((day) => day.openings.length > 0);
  const closed = week.filter((day) => day.openings.length === 0);
  const pickedDays = [...new Set(picked.map(weekdayOf))];
  const start = commonStart(picked);
  const length = commonLength(picked);
  const longer = lengthForAll(openings, picked, length + LENGTH_STEP);
  const canGrow = weeklyHoursPicked(longer) > weeklyHoursPicked(picked);
  const weeks = weeksOfHours(hoursLeft ?? 0, picked);
  const quick = QUICK_DAYS.filter(
    (count) => count <= most && spreadDays(free, count).length === count,
  );

  const dayName = (date: Date, weekday: 'long' | 'short') =>
    date.toLocaleDateString(locale, { weekday });
  const timeParts = (instant: string | number | Date) =>
    new Intl.DateTimeFormat(locale, {
      hour: 'numeric',
      minute: '2-digit',
    }).formatToParts(new Date(instant));
  const timeOf = (instant: string | number | Date) =>
    timeParts(instant)
      .map((part) => part.value)
      .join('');
  /** Without AM or PM: the part of the day above it says which */
  const shortTime = (instant: string | number | Date) =>
    timeParts(instant)
      .filter((part) => part.type !== 'dayPeriod')
      .map((part) => part.value)
      .join('')
      .trim();
  const rangeOf = (time: TutorOpening) =>
    `${timeOf(time.next_start)} – ${timeOf(Date.parse(time.next_start) + time.duration_minutes * 60_000)}`;

  const fillDays = (weekdays: number[], kept: TutorOpening[] = []) =>
    onChange(
      pickForDays(free, weekdays, start ?? usualStart(free), length, kept),
    );
  const toggleDay = (weekday: number) =>
    pickedDays.includes(weekday)
      ? onChange(picked.filter((time) => weekdayOf(time) !== weekday))
      : fillDays([weekday], picked);

  // Times taken for the same reason share one line under the week
  const reasons = new Map<string, string[]>();
  openings.forEach((opening) => {
    const why = takenText?.(opening);
    if (!why) return;
    const when = `${dayName(new Date(opening.next_start), 'short')} ${timeOf(opening.next_start)}`;
    reasons.set(why, [...(reasons.get(why) ?? []), when]);
  });

  /** Why a day is not at the time the others are, or which weeks are open */
  const noteOf = (time: TutorOpening) => {
    const sameDay = (opening: TutorOpening) =>
      weekdayOf(opening) === weekdayOf(time) && startOf(opening) === start;
    if (startOf(time) !== start && !free.some(sameDay)) {
      const wanted = picked.find((item) => startOf(item) === start)!;
      const busy = openings.find(sameDay);
      return t('SESSION_CHANGES.SET_TIMES.CLOSEST', {
        time: timeOf(wanted.next_start),
        why: (busy && takenText?.(busy)) ?? '',
        context: busy ? 'BUSY' : undefined,
      });
    }
    const open = openings.find((item) => openingKey(item) === openingKey(time));
    if ((open?.open_weeks ?? 0) < (open?.published_weeks ?? 0))
      return t('SESSION_CHANGES.WEEKLY.OPEN_WEEKS', {
        open: open?.open_weeks,
        total: open?.published_weeks,
      });
    return null;
  };

  const timeCell = (weekday: number, minutes: number, joined: boolean) => {
    const opening = openings.find(
      (item) => weekdayOf(item) === weekday && startOf(item) === minutes,
    );
    if (!opening)
      return <span key={weekday} className="week-planner__none" aria-hidden />;
    const selected = picked.some(
      (time) => openingKey(time) === openingKey(opening),
    );
    const taken = selected ? null : takenText?.(opening);
    const inside = !selected && isInside(picked, opening);
    const full = picked.length >= most && !pickedDays.includes(weekday);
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
        aria-label={`${dayName(new Date(opening.next_start), 'long')} ${timeOf(opening.next_start)}`}
        title={taken ?? undefined}
        disabled={!!taken || (full && !selected)}
        onClick={() => onChange(tapTime(picked, opening, length, most))}
      >
        {shortTime(opening.next_start)}
      </button>
    );
  };

  const pickRow = (time: TutorOpening) => {
    const date = new Date(time.next_start);
    const note = noteOf(time);
    return (
      <li key={openingKey(time)} className="week-planner__pick-row">
        <span className="week-planner__pick-day" aria-hidden="true">
          {dayName(date, 'short')}
        </span>
        <span className="week-planner__pick-when">{rangeOf(time)}</span>
        <IconButton
          size="small"
          className="week-planner__remove"
          aria-label={t('SESSION_CHANGES.SET_TIMES.REMOVE', {
            time: `${dayName(date, 'long')} ${rangeOf(time)}`,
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

  const columns = { '--planner-days': open.length } as CSSProperties;

  return (
    <div className="week-planner">
      <div className="week-planner__main">
        {picked.length === 0 ? (
          <div className="week-planner__bar">
            <AutoAwesomeRounded aria-hidden="true" />
            <span className="week-planner__bar-text">
              <strong>{t('SESSION_CHANGES.SET_TIMES.QUICK')}</strong>
              {t('SESSION_CHANGES.SET_TIMES.QUICK_TEXT')}
            </span>
            <span className="week-planner__quick">
              {quick.map((count) => (
                <button
                  key={count}
                  type="button"
                  onClick={() => fillDays(spreadDays(free, count))}
                >
                  {t('SESSION_CHANGES.SET_TIMES.QUICK_DAYS', { count })}
                </button>
              ))}
            </span>
          </div>
        ) : (
          <div className="week-planner__bar">
            <EventRepeatRounded aria-hidden="true" />
            <span className="week-planner__bar-text">
              <strong>{t('SESSION_CHANGES.SET_TIMES.SAME')}</strong>
            </span>
            <select
              aria-label={t('SESSION_CHANGES.SET_TIMES.SAME_TIME')}
              value={start ?? ''}
              onChange={(event) =>
                onChange(
                  pickForDays(
                    free,
                    pickedDays,
                    Number(event.target.value),
                    length,
                  ),
                )
              }
            >
              {startTimes(free, pickedDays).map(({ part, starts }) => (
                <optgroup
                  key={part}
                  label={t(`SESSION_CHANGES.SET_TIMES.${part}`)}
                >
                  {starts.map((item) => (
                    <option key={item.minutes} value={item.minutes}>
                      {timeOf(item.sample)}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
            <span className="picked-lengths__stepper">
              <IconButton
                size="small"
                aria-label={t('SESSION_CHANGES.SET_TIMES.ALL_SHORTER')}
                disabled={length <= LENGTH_STEP}
                onClick={() =>
                  onChange(lengthForAll(openings, picked, length - LENGTH_STEP))
                }
              >
                <RemoveRounded fontSize="small" />
              </IconButton>
              <span className="picked-lengths__length" aria-live="polite">
                {lengthLabel(length, t)}
              </span>
              <IconButton
                size="small"
                aria-label={t('SESSION_CHANGES.SET_TIMES.ALL_LONGER')}
                disabled={!canGrow}
                onClick={() => onChange(longer)}
              >
                <AddRounded fontSize="small" />
              </IconButton>
            </span>
          </div>
        )}

        <div className="week-planner__grid" style={columns}>
          {open.map((day) => {
            const on = pickedDays.includes(day.weekday);
            const none = !free.some((item) => weekdayOf(item) === day.weekday);
            return (
              <button
                key={day.weekday}
                type="button"
                className={`week-planner__day${on ? ' is-selected' : ''}`}
                aria-pressed={on}
                aria-label={dayName(day.sample, 'long')}
                disabled={!on && (none || picked.length >= most)}
                onClick={() => toggleDay(day.weekday)}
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
      </div>

      <aside className="week-planner__side">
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
        {children}
      </aside>
    </div>
  );
};

export default WeekPlanner;
