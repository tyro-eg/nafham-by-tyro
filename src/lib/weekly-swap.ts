/**
 * Changing a package's weekly times by swapping them one at a time (chat,
 * 20 Dec 2026): each current time can be swapped for one of the tutor's
 * open times of the same length, so the new pattern always takes the same
 * hours a week as now. Lengths and days change on the week planner.
 * Every entry is UTC { wday, minute_of_day, duration_minutes }, Sunday = 0.
 * The flow's state lives in swapReducer, so every step is tested here.
 */
import type { WeeklyEntry } from '../hooks/useFreezes';
import { localParts, weeklyEntryDate } from './usual-times';

const WEEK_MINUTES = 7 * 1440;

/** Which current time (by index) becomes which new one */
export type Swaps = Record<number, WeeklyEntry>;

/**
 * How many weekly times a new pattern may name (ScheduleChangeRequest::MAX_ENTRIES).
 * Since 20 Dec 2026 a change may also name as many as the course has now, so
 * a swap, which keeps the count, is never refused for it.
 */
export const MAX_SWAP_TIMES = 5;

/** An opening, marked when the student has another lesson then */
export type SwapOpening = WeeklyEntry & { student_busy?: string | null };

/** The soonest new times can start (ScheduleChangeRequest::MIN_LEAD) */
export const MIN_LEAD_HOURS = 48;
/** ... and the latest (ScheduleChangeRequest::MAX_LEAD) */
const MAX_LEAD_DAYS = 90;
const SATURDAY = 6;

const cairoDayIn = (hours: number, now: Date) =>
  new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Africa/Cairo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date(now.getTime() + hours * 3_600_000));

/**
 * The first day new times can apply, YYYY-MM-DD, as the server counts it:
 * 48 hours from now on Cairo's calendar. The phone's own date + 2 was a
 * day early west of Cairo late in the evening (found by the app's stress
 * test, 20 Dec 2026) and the proposal was refused.
 */
export const firstChangeDay = (now: Date = new Date()) =>
  cairoDayIn(MIN_LEAD_HOURS, now);

/** The latest first day (ScheduleChangeRequest::MAX_LEAD) */
export const lastChangeDay = (now: Date = new Date()) =>
  cairoDayIn(MAX_LEAD_DAYS * 24, now);

/**
 * The day the change window suggests: the first Saturday new times can start,
 * so no week is half old times and half new ones. The app asks for the same.
 */
export const suggestedChangeDay = (now: Date = new Date()) => {
  const day = new Date(`${firstChangeDay(now)}T00:00:00Z`);
  day.setUTCDate(day.getUTCDate() + ((SATURDAY - day.getUTCDay() + 7) % 7));
  return day.toISOString().slice(0, 10);
};

/** The same times, whatever their order: for telling patterns apart */
export const patternKey = (pattern: WeeklyEntry[]) =>
  pattern
    .map((e) => `${e.wday}-${e.minute_of_day}-${e.duration_minutes}`)
    .sort()
    .join(',');

/** Only the time itself, not an opening's week counts */
export const entryOnly = ({
  wday,
  minute_of_day,
  duration_minutes,
}: WeeklyEntry): WeeklyEntry => ({ wday, minute_of_day, duration_minutes });

export const sameEntry = (a: WeeklyEntry, b: WeeklyEntry) =>
  a.wday === b.wday &&
  a.minute_of_day === b.minute_of_day &&
  a.duration_minutes === b.duration_minutes;

const startOf = (entry: WeeklyEntry) => entry.wday * 1440 + entry.minute_of_day;

/** Whether two weekly times overlap, across the end of the week too */
export const overlaps = (a: WeeklyEntry, b: WeeklyEntry) => {
  // How many minutes after a's start b starts, going round the week
  const gap =
    (((startOf(b) - startOf(a)) % WEEK_MINUTES) + WEEK_MINUTES) % WEEK_MINUTES;
  return (
    gap < a.duration_minutes ||
    (WEEK_MINUTES - gap) % WEEK_MINUTES < b.duration_minutes
  );
};

/** The new pattern: every current time, swapped where the family chose to */
export const buildSwapPattern = (current: WeeklyEntry[], swaps: Swaps) =>
  current.map((entry, index) => swaps[index] ?? entry);

/**
 * The open times the current time at `index` can be swapped for: the same
 * length, not one of the current times, the student free then, and clear
 * of every time the new pattern keeps (the other current times and the
 * other swaps). The server refuses each of the others.
 */
export const swapChoices = <T extends SwapOpening>(
  openings: T[],
  current: WeeklyEntry[],
  swaps: Swaps,
  index: number,
): T[] => {
  const row = current[index];
  if (!row) return [];
  const others = buildSwapPattern(current, swaps).filter((_, i) => i !== index);
  return openings.filter(
    (opening) =>
      opening.duration_minutes === row.duration_minutes &&
      !opening.student_busy &&
      !current.some((entry) => sameEntry(entry, opening)) &&
      !others.some((entry) => overlaps(entry, opening)),
  );
};

/** Saturday first, as the week runs for most of our families */
const dayOrder = (weekday: number) => (weekday + 1) % 7;

export interface SwapDay<T> {
  /** The viewer's weekday, 0 = Sunday */
  weekday: number;
  /** That day's times, earliest first */
  items: T[];
}

/** The times grouped by the viewer's own day, Saturday to Friday */
export const groupByLocalDay = <T extends WeeklyEntry>(
  entries: T[],
  timeZone?: string,
  now: Date = new Date(),
): SwapDay<T>[] => {
  const days = new Map<number, { minutes: number; item: T }[]>();
  entries.forEach((item) => {
    const { weekday, minutes } = localParts(
      weeklyEntryDate(item, now),
      timeZone,
    );
    days.set(weekday, [...(days.get(weekday) ?? []), { minutes, item }]);
  });
  return Array.from(days.entries())
    .sort(([a], [b]) => dayOrder(a) - dayOrder(b))
    .map(([weekday, list]) => ({
      weekday,
      items: list.sort((a, b) => a.minutes - b.minutes).map((x) => x.item),
    }));
};

/**
 * Whether the time at `index` can go back to what it was: not when another
 * swap has taken its place since (the pattern would overlap, and be refused)
 */
export const canUndo = (
  current: WeeklyEntry[],
  swaps: Swaps,
  index: number,
) => {
  const original = current[index];
  if (!original || !swaps[index]) return false;
  const others = buildSwapPattern(current, swaps).filter((_, i) => i !== index);
  return !others.some((entry) => overlaps(entry, original));
};

export interface SwapState {
  swaps: Swaps;
  /** The current time being swapped, if any */
  editing: number | null;
}

export type SwapAction =
  | { type: 'change'; index: number }
  | { type: 'cancel' }
  | { type: 'pick'; index: number; entry: WeeklyEntry }
  | { type: 'undo'; index: number; current: WeeklyEntry[] };

/** With a single weekly time, its picker is open from the start */
export const initialSwapState = (count: number): SwapState => ({
  swaps: {},
  editing: count === 1 ? 0 : null,
});

export const swapReducer = (
  state: SwapState,
  action: SwapAction,
): SwapState => {
  switch (action.type) {
    case 'change':
      return { ...state, editing: action.index };
    case 'cancel':
      return { ...state, editing: null };
    case 'pick':
      return {
        swaps: { ...state.swaps, [action.index]: entryOnly(action.entry) },
        editing: null,
      };
    case 'undo': {
      if (!canUndo(action.current, state.swaps, action.index)) return state;
      const swaps = { ...state.swaps };
      delete swaps[action.index];
      return {
        swaps,
        editing: state.editing === action.index ? null : state.editing,
      };
    }
    default:
      return state;
  }
};

/** At least one time swapped and no picker open: ready to send */
export const readyToSend = (state: SwapState) =>
  state.editing === null && Object.keys(state.swaps).length > 0;
