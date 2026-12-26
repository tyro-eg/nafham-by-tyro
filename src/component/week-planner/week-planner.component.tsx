import { FC, useMemo, type ReactNode } from 'react';

import type { TutorOpening } from '../../modules/buy/pick-times';
import { ForAllDays, QuickStart } from './planner-bar.component';
import PlannerGrid from './planner-grid.component';
import PlannerSummary from './planner-summary.component';
import {
  commonLength,
  commonStart,
  pickForDays,
  spreadDays,
  tapTime,
  usualStart,
  weekdayOf,
} from './week-planner.utils';

import './week-planner.styles.scss';

/** The quick starts: so many days a week, as far as the hours go */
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
  const free = useMemo(
    () => openings.filter((opening) => !takenText?.(opening)),
    [openings, takenText],
  );
  const length = commonLength(picked);
  const quick = QUICK_DAYS.filter(
    (count) =>
      count <= Math.min(most, hoursLeft ?? most) &&
      spreadDays(free, count).length === count,
  );

  const addDays = (weekdays: number[]) => {
    const start = commonStart(picked) ?? usualStart(free);
    onChange(pickForDays(free, weekdays, start, length, picked));
  };
  const toggleDay = (weekday: number) => {
    const others = picked.filter((time) => weekdayOf(time) !== weekday);
    if (others.length < picked.length) onChange(others);
    else addDays([weekday]);
  };

  return (
    <div className="week-planner">
      <div className="week-planner__main">
        {picked.length > 0 && (
          <ForAllDays free={free} picked={picked} onChange={onChange} />
        )}
        {picked.length === 0 && quick.length > 0 && (
          <QuickStart
            counts={quick}
            onPick={(count) => addDays(spreadDays(free, count))}
          />
        )}
        <PlannerGrid
          openings={openings}
          picked={picked}
          full={picked.length >= most}
          takenText={takenText}
          onDay={toggleDay}
          onTime={(opening) => onChange(tapTime(picked, opening, length, most))}
        />
      </div>
      <aside className="week-planner__side">
        <PlannerSummary
          openings={openings}
          free={free}
          picked={picked}
          most={most}
          onChange={onChange}
          takenText={takenText}
          hoursLeft={hoursLeft}
        />
        {children}
      </aside>
    </div>
  );
};

export default WeekPlanner;
