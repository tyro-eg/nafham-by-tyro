import { FC, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, Button, CircularProgress } from '@mui/material';
import { ArrowForwardRounded } from '@mui/icons-material';

import { changeErrorMessage } from '../../../hooks/useSessionChanges';
import type { WeeklyEntry } from '../../../hooks/useFreezes';
import {
  useProposeScheduleChange,
  useWeeklyOpenings,
} from '../../../hooks/useScheduleChanges';
import {
  sortUsualTimes,
  usualTimeLabel,
  usualTimesList,
  weeklyEntryDate,
} from '../../../lib/usual-times';
import {
  buildSwapPattern,
  groupByLocalDay,
  swapChoices,
  type Swaps,
} from '../../../lib/weekly-swap';
import {
  addDays,
  formatDate,
  localTimeZone,
  today,
} from '../../trial/trial.types';
import type { PackageFlowProps } from './pause-flow';
import {
  Chip,
  Chips,
  MIN_LEAD_DAYS,
  NoteField,
  Question,
  SubmitRow,
  dayChips,
} from './primitives';

interface SwapPickerProps {
  tutorId?: number;
  current: WeeklyEntry[];
  swaps: Swaps;
  index: number;
  locale: string;
  headers: PackageFlowProps['headers'];
  onPick: (entry: WeeklyEntry) => void;
}

/** Where one current time moves to: a day the tutor is open, then a time */
const SwapPicker: FC<SwapPickerProps> = ({
  tutorId,
  current,
  swaps,
  index,
  locale,
  headers,
  onPick,
}) => {
  const { t } = useTranslation();
  const row = current[index];
  const openings = useWeeklyOpenings(
    tutorId,
    row.duration_minutes,
    true,
    headers,
  );
  const days = useMemo(
    () =>
      groupByLocalDay(swapChoices(openings.data ?? [], current, swaps, index)),
    [openings.data, current, swaps, index],
  );
  const [weekday, setWeekday] = useState<number | null>(null);
  const shownDay =
    days.find((day) => day.weekday === weekday) ??
    (days.length === 1 ? days[0] : undefined);

  if (!tutorId)
    return (
      <Alert severity="info" className="assistant-prompt__alert">
        {t('SESSION_CHANGES.CHAT.PROMPT.NO_CHOICES')}
      </Alert>
    );
  if (openings.isLoading) return <CircularProgress size={22} />;
  if (openings.isError)
    return (
      <Alert severity="error" className="assistant-prompt__alert">
        {t('SESSION_CHANGES.WEEKLY.ERROR_LOADING')}
      </Alert>
    );
  if (!days.length)
    return (
      <Alert severity="info" className="assistant-prompt__alert">
        {t('SESSION_CHANGES.CHAT.PROMPT.NO_CHOICES')}
      </Alert>
    );

  const dayName = (entry: WeeklyEntry) =>
    weeklyEntryDate(entry).toLocaleDateString(locale, { weekday: 'long' });
  const timeOf = (entry: WeeklyEntry) =>
    weeklyEntryDate(entry).toLocaleTimeString(locale, {
      hour: 'numeric',
      minute: '2-digit',
    });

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
                selected={
                  swaps[index]?.wday === item.wday &&
                  swaps[index]?.minute_of_day === item.minute_of_day
                }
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

/**
 * Change the weekly times by swapping them one at a time (20 Dec 2026):
 * each current time can move to another time the tutor is open, at the
 * same length, so the hours a week never change. Then from when, and send.
 */
const WeeklyFlow: FC<PackageFlowProps> = ({
  data,
  pkg,
  locale,
  headers,
  onDone,
  onRefused,
}) => {
  const { t } = useTranslation();
  const propose = useProposeScheduleChange();
  const current = useMemo(
    () => sortUsualTimes(pkg.weekly_times ?? []),
    [pkg.weekly_times],
  );
  const [swaps, setSwaps] = useState<Swaps>({});
  const [editing, setEditing] = useState<number | null>(
    current.length === 1 ? 0 : null,
  );
  const earliest = addDays(today(), MIN_LEAD_DAYS);
  const [effectiveFrom, setEffectiveFrom] = useState(earliest);
  const [noteOpen, setNoteOpen] = useState(false);
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);
  const minutes = (count: number) =>
    t('MYSESSIONS.MAIN.CARD.MINUTES_COUNT', { count });
  const swapped = Object.keys(swaps).length > 0;
  const ready = swapped && editing === null;
  // The card scrolls past a set height: bring the send step into view
  const sendRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (ready) sendRef.current?.scrollIntoView({ block: 'nearest' });
  }, [ready]);

  // The other side, who answers the proposal
  const otherName =
    data.viewer_role === 'tutor'
      ? pkg.student?.first_name
      : pkg.tutor?.first_name;
  const named = (key: string, plain: string) =>
    otherName
      ? t(`SESSION_CHANGES.CHAT.PROMPT.${key}`, { name: otherName })
      : t(`SESSION_CHANGES.CHAT.PROMPT.${plain}`);

  const pending = pkg.pending_schedule_change;
  if (pending)
    return (
      <Alert severity="info" className="assistant-prompt__alert">
        {pending.pattern?.length
          ? t('SESSION_CHANGES.CHAT.PROMPT.ALREADY_WAITING', {
              times: usualTimesList(pending.pattern, locale),
            })
          : t('SESSION_CHANGES.CHAT.PROMPT.ALREADY_WAITING_PLAIN')}
      </Alert>
    );
  if (!current.length)
    return (
      <Alert severity="info" className="assistant-prompt__alert">
        {t('SESSION_CHANGES.CHAT.PROMPT.NO_TIMES_YET')}
      </Alert>
    );

  const pick = (index: number, entry: WeeklyEntry) => {
    setError(null);
    // Only the time itself, not the opening's week counts
    const { wday, minute_of_day, duration_minutes } = entry;
    setSwaps({ ...swaps, [index]: { wday, minute_of_day, duration_minutes } });
    setEditing(null);
  };
  const undo = (index: number) => {
    setError(null);
    const next = { ...swaps };
    delete next[index];
    setSwaps(next);
    if (editing === index) setEditing(null);
  };

  const submit = async () => {
    if (!swapped || propose.isPending) return;
    setError(null);
    try {
      await propose.mutateAsync({
        packageId: pkg.id,
        pattern: buildSwapPattern(current, swaps),
        effective_from: effectiveFrom,
        time_zone: localTimeZone(),
        note,
        headers,
      });
      onDone(t('SESSION_CHANGES.CHAT.PROMPT.DONE_WEEKLY'));
    } catch (err) {
      setError(changeErrorMessage(err, t('SESSION_CHANGES.WEEKLY.ERROR')));
      onRefused();
    }
  };

  return (
    <>
      <Question>{named('YOUR_TIMES', 'YOUR_TIMES_PLAIN')}</Question>
      {current.length > 1 && editing === null && !swapped && (
        <p className="assistant-prompt__preview">
          {t('SESSION_CHANGES.CHAT.PROMPT.SWAP_HINT')}
        </p>
      )}
      <ul className="assistant-prompt__times">
        {current.map((entry, index) => {
          const next = swaps[index];
          return (
            <li
              key={`${entry.wday}-${entry.minute_of_day}`}
              className={`assistant-prompt__time-row${
                editing === index ? ' is-editing' : ''
              }`}
            >
              <div className="assistant-prompt__time-line">
                <span className="assistant-prompt__time">
                  {next ? (
                    <>
                      <s>{usualTimeLabel(entry, locale)}</s>
                      <ArrowForwardRounded
                        className="assistant-prompt__arrow"
                        aria-label={t('SESSION_CHANGES.CHAT.PROMPT.MOVES_TO')}
                      />
                      <strong>{usualTimeLabel(next, locale)}</strong>
                    </>
                  ) : (
                    usualTimeLabel(entry, locale)
                  )}
                  <span className="assistant-prompt__time-length">
                    · {minutes(entry.duration_minutes)}
                  </span>
                </span>
                <span className="assistant-prompt__time-actions">
                  {next && (
                    <Button
                      size="small"
                      variant="text"
                      disabled={propose.isPending}
                      onClick={() => undo(index)}
                    >
                      {t('SESSION_CHANGES.CHAT.PROMPT.UNDO')}
                    </Button>
                  )}
                  {editing === index ? (
                    <Button
                      size="small"
                      variant="text"
                      onClick={() => setEditing(null)}
                    >
                      {t('SESSION_CHANGES.CHAT.PROMPT.STOP')}
                    </Button>
                  ) : (
                    <Button
                      size="small"
                      variant="outlined"
                      disabled={propose.isPending}
                      onClick={() => {
                        setError(null);
                        setEditing(index);
                      }}
                    >
                      {t('SESSION_CHANGES.CHAT.PROMPT.CHANGE')}
                    </Button>
                  )}
                </span>
              </div>
              {editing === index && (
                <SwapPicker
                  key={index}
                  tutorId={pkg.tutor?.id ?? data.tutor_id}
                  current={current}
                  swaps={swaps}
                  index={index}
                  locale={locale}
                  headers={headers}
                  onPick={(chosen) => pick(index, chosen)}
                />
              )}
            </li>
          );
        })}
      </ul>

      {ready && (
        <div className="assistant-prompt__swap" ref={sendRef}>
          <Question>{t('SESSION_CHANGES.CHAT.PROMPT.FROM_WHEN')}</Question>
          <Chips>
            {dayChips(earliest).map((day) => (
              <Chip
                key={day}
                selected={effectiveFrom === day}
                onClick={() => setEffectiveFrom(day)}
              >
                {formatDate(day, locale)}
              </Chip>
            ))}
          </Chips>
          <p className="assistant-prompt__preview">
            {t('SESSION_CHANGES.CHAT.PROMPT.BEFORE_STAYS')}
          </p>
          {noteOpen ? (
            <NoteField value={note} onChange={setNote} />
          ) : (
            <Button
              size="small"
              variant="text"
              className="assistant-prompt__add-note"
              onClick={() => setNoteOpen(true)}
            >
              {t('SESSION_CHANGES.CHAT.PROMPT.ADD_NOTE')}
            </Button>
          )}
          {error && <Alert severity="error">{error}</Alert>}
          <p className="assistant-prompt__preview">
            {named('WAITS_FOR', 'WAITS_FOR_PLAIN')}
          </p>
          <SubmitRow
            label={named('SEND_TO', 'SEND_WEEKLY')}
            onSubmit={submit}
            pending={propose.isPending}
          />
        </div>
      )}
    </>
  );
};

export default WeeklyFlow;
