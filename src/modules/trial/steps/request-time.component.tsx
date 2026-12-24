import { FC, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { MenuItem, TextField } from '@mui/material';

import type { BusyTime } from '../../../hooks/useTrial';
import {
  busyAt,
  dayOf,
  daysBetween,
  formatDate,
  formatTime,
  localTimeZone,
  startTimesOn,
} from '../trial.types';
import BusyNote from './busy-note.component';

interface RequestTimeProps {
  /** The search's first and last local day, yyyy-mm-dd */
  from: string;
  to: string;
  /** Local hours a trial may start in */
  window: { start: number; end: number };
  /** The chosen start, ISO */
  value?: string;
  /** The student's own lessons: those times are switched off */
  busy?: BusyTime[];
  /** Undefined when the day shown has no free time */
  onChange: (startTime: string | undefined) => void;
}

/**
 * One start time for a request, in 30-minute steps in the family's zone:
 * a day of the search's range, then a time inside the time window. The
 * first possible time, clear of the student's own lessons, is picked
 * straight away.
 */
const RequestTime: FC<RequestTimeProps> = ({
  from,
  to,
  window,
  value,
  busy,
  onChange,
}) => {
  const { t, i18n } = useTranslation();
  const locale = `${i18n.language}-u-nu-latn`;

  // Only the days that still have a time far enough ahead
  const days = useMemo(
    () =>
      daysBetween(from, to)
        .map((day) => {
          const times = startTimesOn(day, window);
          return {
            day,
            times,
            free: times.filter((time) => !busyAt(time, busy)),
          };
        })
        .filter((entry) => entry.times.length > 0),
    [from, to, window, busy],
  );
  const [dayChoice, setDayChoice] = useState<string | undefined>(
    value ? dayOf(value) : undefined,
  );
  const entry =
    days.find((item) => item.day === dayChoice) ??
    days.find((item) => item.free.length > 0) ??
    days[0];
  const valid = !!value && !!entry?.free.includes(value);

  // Keep a valid choice: the first free time of the day shown, or none
  const fallback = entry?.free[0];
  useEffect(() => {
    if (!valid && value !== fallback) onChange(fallback);
  }, [valid, value, fallback, onChange]);

  if (!entry) {
    return <p className="trial__hint">{t('TRIAL.MATCH.NO_TIMES')}</p>;
  }

  return (
    <div className="trial-ask">
      <div className="trial-ask__fields">
        <TextField
          select
          size="small"
          label={t('TRIAL.MATCH.DAY')}
          value={entry.day}
          onChange={(event) => {
            const day = event.target.value;
            setDayChoice(day);
            const next = days.find((item) => item.day === day);
            if (next) onChange(next.free[0]);
          }}
        >
          {days.map((item) => (
            <MenuItem key={item.day} value={item.day}>
              {formatDate(item.day, locale)}
            </MenuItem>
          ))}
        </TextField>
        <TextField
          select
          size="small"
          label={t('TRIAL.MATCH.TIME')}
          value={valid ? value : (fallback ?? '')}
          onChange={(event) => onChange(event.target.value)}
        >
          {entry.times.map((time) => (
            <MenuItem key={time} value={time} disabled={!!busyAt(time, busy)}>
              {formatTime(time, locale)}
            </MenuItem>
          ))}
        </TextField>
      </div>
      <BusyNote times={entry.times} busy={busy} />
      <p className="trial-ask__zone">
        {t('TRIAL.WHEN.TIMEZONE', { tz: localTimeZone() })}
      </p>
    </div>
  );
};

export default RequestTime;
