import { FC, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, CircularProgress } from '@mui/material';

import type { WeeklyEntry } from '../../../hooks/useFreezes';
import type { ChangeHeaders } from '../../../hooks/useSessionChanges';
import { useChangeOpenings } from '../../../hooks/useScheduleChanges';
import { usualTimeLabel, weeklyEntryDate } from '../../../lib/usual-times';
import {
  groupByLocalDay,
  sameEntry,
  swapChoices,
  type Swaps,
} from '../../../lib/weekly-swap';
import { Chip, Chips, Question } from './primitives';
import { onClock } from '../../../lib/clock';
import { formatTime } from '../../../lib/format-instant';

interface SwapPickerProps {
  packageId: number;
  current: WeeklyEntry[];
  swaps: Swaps;
  index: number;
  locale: string;
  headers?: ChangeHeaders;
  onPick: (entry: WeeklyEntry) => void;
}

/** Where one current time moves to: a day the tutor is open, then a time */
const SwapPicker: FC<SwapPickerProps> = ({
  packageId,
  current,
  swaps,
  index,
  locale,
  headers,
  onPick,
}) => {
  const { t } = useTranslation();
  const row = current[index];
  const openings = useChangeOpenings(packageId, row.duration_minutes, headers);
  const days = useMemo(
    () =>
      groupByLocalDay(swapChoices(openings.data ?? [], current, swaps, index)),
    [openings.data, current, swaps, index],
  );
  const [weekday, setWeekday] = useState<number | null>(null);
  // A single day needs no choosing
  const shownDay =
    days.find((day) => day.weekday === weekday) ??
    (days.length === 1 ? days[0] : undefined);

  if (openings.isLoading) return <CircularProgress size={22} />;
  if (openings.isError || !days.length)
    return (
      <Alert
        severity={openings.isError ? 'error' : 'info'}
        className="assistant-prompt__alert"
      >
        {openings.isError
          ? t('SESSION_CHANGES.WEEKLY.ERROR_LOADING')
          : t('SESSION_CHANGES.CHAT.PROMPT.NO_CHOICES')}
      </Alert>
    );

  const dayName = (entry: WeeklyEntry) =>
    weeklyEntryDate(entry).toLocaleDateString(
      locale,
      onClock({ weekday: 'long' }),
    );
  const timeOf = (entry: WeeklyEntry) =>
    formatTime(weeklyEntryDate(entry), locale);
  const picked = swaps[index];

  return (
    <div className="assistant-prompt__swap">
      <Question>
        {t('SESSION_CHANGES.CHAT.PROMPT.WHICH_DAY', {
          time: usualTimeLabel(row, locale),
        })}
      </Question>
      <Chips>
        {days.map((day) => (
          <Chip
            key={day.weekday}
            selected={shownDay?.weekday === day.weekday}
            onClick={() => setWeekday(day.weekday)}
          >
            {dayName(day.items[0])}
          </Chip>
        ))}
      </Chips>
      {shownDay && (
        <>
          <Question>{t('SESSION_CHANGES.CHAT.PROMPT.WHICH_TIME')}</Question>
          <Chips>
            {shownDay.items.map((item) => (
              <Chip
                key={`${item.wday}-${item.minute_of_day}`}
                selected={!!picked && sameEntry(picked, item)}
                onClick={() => onPick(item)}
              >
                {timeOf(item)}
              </Chip>
            ))}
          </Chips>
        </>
      )}
    </div>
  );
};

export default SwapPicker;
