import { FC, useMemo, useState, type ReactNode } from 'react';
import { Trans, useTranslation } from 'react-i18next';
import { IconButton } from '@mui/material';
import {
  CheckRounded,
  DeleteOutlineRounded,
  EventAvailableRounded,
} from '@mui/icons-material';

import {
  canPick,
  inWeekOrder,
  isPicked,
  lengthLabel,
  openingKey,
  togglePick,
  weeklyHoursPicked,
  type TutorOpening,
} from '../../modules/buy/pick-times';
import LengthStepper from '../weekly-times-picker/length-stepper.component';
import {
  byDayPart,
  firstDay,
  isCovered,
  plannerDays,
  weeksOfHours,
} from './week-planner.utils';

import './week-planner.styles.scss';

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
 * Planning the lessons' week (26 Dec 2026): the days across the top, the
 * chosen day's open times under them, and beside them "Your week", where
 * the picked times are always in sight, each to make longer or shorter or
 * to drop. Times on the viewer's clock.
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
  const days = useMemo(() => plannerDays(openings, picked), [openings, picked]);
  const [chosen, setChosen] = useState<number | null>(null);
  const shown = days[chosen ?? firstDay(days)];
  const full = picked.length >= most;
  const weeks = weeksOfHours(hoursLeft ?? 0, picked);

  const dayName = (date: Date, weekday: 'long' | 'short') =>
    date.toLocaleDateString(locale, { weekday });
  const timeOf = (instant: string | number) =>
    new Date(instant).toLocaleTimeString(locale, {
      hour: 'numeric',
      minute: '2-digit',
    });
  const rangeOf = (time: TutorOpening) =>
    `${timeOf(time.next_start)} – ${timeOf(
      Date.parse(time.next_start) + time.duration_minutes * 60_000,
    )}`;

  // Times taken for the same reason share one line under the day
  const reasons = new Map<string, string[]>();
  shown.openings.forEach((opening) => {
    const why = isPicked(picked, opening) ? null : takenText?.(opening);
    if (why)
      reasons.set(why, [
        ...(reasons.get(why) ?? []),
        timeOf(opening.next_start),
      ]);
  });

  const timeButton = (opening: TutorOpening) => {
    const selected = isPicked(picked, opening);
    const taken = selected ? null : (takenText?.(opening) ?? null);
    const covered = isCovered(picked, opening);
    const blocked = !!taken || !canPick(picked, opening, most);
    const someWeeks =
      (opening.open_weeks ?? 0) < (opening.published_weeks ?? 0);
    const weeksText = someWeeks
      ? t('SESSION_CHANGES.WEEKLY.OPEN_WEEKS', {
          open: opening.open_weeks,
          total: opening.published_weeks,
        })
      : undefined;
    const state = [
      selected && 'is-selected',
      taken && 'is-taken',
      covered && !taken && 'is-covered',
    ].filter(Boolean);
    return (
      <button
        key={openingKey(opening)}
        type="button"
        className={['week-planner__time', ...state].join(' ')}
        aria-pressed={selected}
        disabled={blocked}
        title={taken ?? (blocked ? t('BUY.TIMES.BLOCKED') : weeksText)}
        onClick={() => onChange(togglePick(picked, opening, most))}
      >
        {selected && <CheckRounded aria-hidden="true" />}
        <span>{timeOf(opening.next_start)}</span>
        {someWeeks && (
          <span className="week-planner__weeks" aria-label={weeksText}>
            {opening.open_weeks}/{opening.published_weeks}
          </span>
        )}
      </button>
    );
  };

  return (
    <div className="week-planner">
      <section className="week-planner__pick">
        <div className="week-planner__days">
          {days.map((day) => {
            const none = day.openings.length === 0 && day.picked.length === 0;
            const active = day.weekday === shown.weekday;
            return (
              <button
                key={day.weekday}
                type="button"
                className={`week-planner__day${active ? ' is-active' : ''}${day.picked.length ? ' has-picks' : ''}`}
                aria-pressed={active}
                aria-label={dayName(day.sample, 'long')}
                disabled={none}
                onClick={() => setChosen(day.weekday)}
              >
                <span className="week-planner__day-name">
                  {dayName(day.sample, 'short')}
                </span>
                <span className="week-planner__day-note">
                  {day.picked.length > 0 ? (
                    <>
                      <CheckRounded aria-hidden="true" />
                      {day.picked.length}
                    </>
                  ) : none ? (
                    '–'
                  ) : (
                    <Trans
                      i18nKey="SESSION_CHANGES.SET_TIMES.DAY_OPEN"
                      values={{ count: day.openings.length }}
                      components={{
                        1: <span className="week-planner__open-word" />,
                      }}
                    />
                  )}
                </span>
              </button>
            );
          })}
        </div>

        <h5 className="week-planner__day-title">
          {dayName(shown.sample, 'long')}
        </h5>
        {byDayPart(shown.openings).map(({ part, openings: times }) => (
          <div key={part} className="week-planner__part">
            <span className="week-planner__part-name">
              {t(`SESSION_CHANGES.SET_TIMES.${part}`)}
            </span>
            <div className="week-planner__times">{times.map(timeButton)}</div>
          </div>
        ))}
        {reasons.size > 0 && (
          <ul className="week-planner__taken">
            {[...reasons].map(([why, times]) => (
              <li key={why}>
                <strong>{times.join(', ')}</strong>: {why}
              </li>
            ))}
          </ul>
        )}
        {full && (
          <p className="week-planner__full" role="status">
            {t('SESSION_CHANGES.SET_TIMES.FULL', { count: most })}
          </p>
        )}
      </section>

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
            <ul className="week-planner__picks">
              {inWeekOrder(picked).map((time) => {
                const day = dayName(new Date(time.next_start), 'long');
                return (
                  <li key={openingKey(time)} className="week-planner__pick-row">
                    <span className="week-planner__pick-when">
                      <strong>{day}</strong>
                      <span>{rangeOf(time)}</span>
                    </span>
                    <IconButton
                      size="small"
                      className="week-planner__remove"
                      aria-label={t('SESSION_CHANGES.SET_TIMES.REMOVE', {
                        time: `${day} ${rangeOf(time)}`,
                      })}
                      onClick={() => onChange(togglePick(picked, time, most))}
                    >
                      <DeleteOutlineRounded fontSize="small" />
                    </IconButton>
                    <LengthStepper
                      time={time}
                      openings={openings}
                      picked={picked}
                      onChange={onChange}
                      takenText={takenText}
                    />
                  </li>
                );
              })}
            </ul>
          )}
          {picked.length > 0 && (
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
          )}
        </div>
        {children}
      </aside>
    </div>
  );
};

export default WeekPlanner;
