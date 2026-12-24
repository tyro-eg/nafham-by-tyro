import {
  addDays,
  addMonths,
  addWeeks,
  endOfMonth,
  endOfWeek,
  format,
  isValid,
  parseISO,
  startOfMonth,
  startOfWeek,
} from 'date-fns';

/** Days as YYYY-MM-DD, both included; one end alone is open on the other */
export interface DateRange {
  from?: string;
  to?: string;
}

export const DATE_PRESETS = [
  'today',
  'this_week',
  'next_week',
  'last_week',
  'this_month',
  'last_month',
] as const;
export type DatePreset = (typeof DATE_PRESETS)[number];

const day = (date: Date) => format(date, 'yyyy-MM-dd');

/** Weeks run Sunday to Saturday, as in the calendar and the list */
export const presetRange = (preset: DatePreset, today: Date): DateRange => {
  const week = (offset: number) => {
    const date = addWeeks(today, offset);
    return { from: day(startOfWeek(date)), to: day(endOfWeek(date)) };
  };
  const month = (offset: number) => {
    const date = addMonths(today, offset);
    return { from: day(startOfMonth(date)), to: day(endOfMonth(date)) };
  };
  return {
    today: { from: day(today), to: day(today) },
    this_week: week(0),
    next_week: week(1),
    last_week: week(-1),
    this_month: month(0),
    last_month: month(-1),
  }[preset];
};

export const presetOf = (
  range: DateRange,
  today: Date,
): DatePreset | undefined =>
  DATE_PRESETS.find((preset) => {
    const { from, to } = presetRange(preset, today);
    return from === range.from && to === range.to;
  });

const readDay = (value: string | null): string | undefined =>
  value && /^\d{4}-\d{2}-\d{2}$/.test(value) && isValid(parseISO(value))
    ? value
    : undefined;

/** From the address; anything that isn't a day is left out */
export const readRange = (params: URLSearchParams): DateRange => ({
  from: readDay(params.get('from')),
  to: readDay(params.get('to')),
});

/** The range as moments: the first day's start, and the start after the last */
export const rangeMoments = ({ from, to }: DateRange) => ({
  starts_from: from && parseISO(from).toISOString(),
  starts_before: to && addDays(parseISO(to), 1).toISOString(),
});
