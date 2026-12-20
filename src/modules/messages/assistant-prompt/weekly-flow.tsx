import {
  FC,
  ReactNode,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
} from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, Button } from '@mui/material';
import { ArrowForwardRounded } from '@mui/icons-material';

import type { WeeklyEntry } from '../../../hooks/useFreezes';
import { useProposeScheduleChange } from '../../../hooks/useScheduleChanges';
import { changeErrorMessage } from '../../../hooks/useSessionChanges';
import {
  sortUsualTimes,
  usualTimeLabel,
  usualTimesList,
} from '../../../lib/usual-times';
import {
  MAX_SWAP_TIMES,
  buildSwapPattern,
  canUndo,
  firstChangeDay,
  initialSwapState,
  patternKey,
  readyToSend,
  swapReducer,
} from '../../../lib/weekly-swap';
import { formatDate, localTimeZone } from '../../trial/trial.types';
import type { PackageFlowProps } from './pause-flow';
import {
  Chip,
  Chips,
  NoteField,
  Question,
  SubmitRow,
  dayChips,
} from './primitives';
import SwapPicker from './swap-picker';

interface TimeRowProps {
  entry: WeeklyEntry;
  next?: WeeklyEntry;
  editing: boolean;
  disabled: boolean;
  locale: string;
  onChange: () => void;
  onCancel: () => void;
  /** Left out when the old time has been taken by another swap since */
  onUndo?: () => void;
  children?: ReactNode;
}

/** One current weekly time: as it is, or "old → new", with its buttons */
const TimeRow: FC<TimeRowProps> = ({
  entry,
  next,
  editing,
  disabled,
  locale,
  onChange,
  onCancel,
  onUndo,
  children,
}) => {
  const { t } = useTranslation();
  const label = usualTimeLabel(entry, locale);
  return (
    <li className={`assistant-prompt__time-row${editing ? ' is-editing' : ''}`}>
      <div className="assistant-prompt__time-line">
        <span className="assistant-prompt__time">
          {next ? (
            <>
              <s>{label}</s>
              <ArrowForwardRounded
                className="assistant-prompt__arrow"
                aria-label={t('SESSION_CHANGES.CHAT.PROMPT.MOVES_TO')}
              />
              <strong>{usualTimeLabel(next, locale)}</strong>
            </>
          ) : (
            label
          )}
          <span className="assistant-prompt__time-length">
            ·{' '}
            {t('MYSESSIONS.MAIN.CARD.MINUTES_COUNT', {
              count: entry.duration_minutes,
            })}
          </span>
        </span>
        <span className="assistant-prompt__time-actions">
          {next && onUndo && (
            <Button
              size="small"
              variant="text"
              disabled={disabled}
              onClick={onUndo}
            >
              {t('SESSION_CHANGES.CHAT.PROMPT.UNDO')}
            </Button>
          )}
          {editing ? (
            <Button size="small" variant="text" onClick={onCancel}>
              {t('SESSION_CHANGES.CHAT.PROMPT.STOP')}
            </Button>
          ) : (
            <Button
              size="small"
              variant="outlined"
              disabled={disabled}
              onClick={onChange}
            >
              {t('SESSION_CHANGES.CHAT.PROMPT.CHANGE')}
            </Button>
          )}
        </span>
      </div>
      {children}
    </li>
  );
};

/**
 * Change the weekly times by swapping them one at a time (20 Dec 2026):
 * each current time can move to another time the tutor is open, at the
 * same length, so the hours a week never change. Then from when, and send.
 * The steps are swapReducer's (src/lib/weekly-swap.ts).
 */
const WeeklyFlow: FC<PackageFlowProps> = (props) => {
  const { t } = useTranslation();
  const { pkg, locale } = props;
  const current = useMemo(
    () => sortUsualTimes(pkg.weekly_times ?? []),
    [pkg.weekly_times],
  );

  // What the server would refuse anyway, said before any step
  const pending = pkg.pending_schedule_change;
  const stop = pending
    ? pending.pattern?.length
      ? t('SESSION_CHANGES.CHAT.PROMPT.ALREADY_WAITING', {
          times: usualTimesList(pending.pattern, locale),
        })
      : t('SESSION_CHANGES.CHAT.PROMPT.ALREADY_WAITING_PLAIN')
    : !current.length
      ? t('SESSION_CHANGES.CHAT.PROMPT.NO_TIMES_YET')
      : current.length > MAX_SWAP_TIMES
        ? t('SESSION_CHANGES.CHAT.PROMPT.TOO_MANY', {
            times: current.length,
            max: MAX_SWAP_TIMES,
          })
        : null;
  if (stop)
    return (
      <Alert severity="info" className="assistant-prompt__alert">
        {stop}
      </Alert>
    );

  // Swaps are by row: when the chat re-reads other times (after a
  // refusal, say), the form starts again rather than mix them up
  return <SwapForm key={patternKey(current)} {...props} current={current} />;
};

/** The steps: rows to swap, from when, send */
const SwapForm: FC<PackageFlowProps & { current: WeeklyEntry[] }> = ({
  data,
  pkg,
  current,
  locale,
  headers,
  onDone,
  onRefused,
}) => {
  const { t } = useTranslation();
  const propose = useProposeScheduleChange();
  const [state, dispatch] = useReducer(
    swapReducer,
    current.length,
    initialSwapState,
  );
  // As the server counts it: 48 hours ahead, on Cairo's calendar
  const earliest = firstChangeDay();
  const [effectiveFrom, setEffectiveFrom] = useState(earliest);
  const [noteOpen, setNoteOpen] = useState(false);
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);
  const ready = readyToSend(state);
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

  // A second tap lands before the button greys out: send once
  const sending = useRef(false);

  const act = (action: Parameters<typeof dispatch>[0]) => {
    setError(null);
    dispatch(action);
  };

  const submit = async () => {
    if (!ready || sending.current) return;
    sending.current = true;
    setError(null);
    try {
      await propose.mutateAsync({
        packageId: pkg.id,
        pattern: buildSwapPattern(current, state.swaps),
        effective_from: effectiveFrom,
        time_zone: localTimeZone(),
        note,
        headers,
      });
      onDone(t('SESSION_CHANGES.CHAT.PROMPT.DONE_WEEKLY'));
    } catch (err) {
      setError(changeErrorMessage(err, t('SESSION_CHANGES.WEEKLY.ERROR')));
      onRefused();
    } finally {
      sending.current = false;
    }
  };

  return (
    <>
      <Question>{named('YOUR_TIMES', 'YOUR_TIMES_PLAIN')}</Question>
      {current.length > 1 &&
        state.editing === null &&
        !Object.keys(state.swaps).length && (
          <p className="assistant-prompt__preview">
            {t('SESSION_CHANGES.CHAT.PROMPT.SWAP_HINT')}
          </p>
        )}
      <ul className="assistant-prompt__times">
        {current.map((entry, index) => (
          <TimeRow
            key={`${entry.wday}-${entry.minute_of_day}`}
            entry={entry}
            next={state.swaps[index]}
            editing={state.editing === index}
            disabled={propose.isPending}
            locale={locale}
            onChange={() => act({ type: 'change', index })}
            onCancel={() => act({ type: 'cancel' })}
            onUndo={
              canUndo(current, state.swaps, index)
                ? () => act({ type: 'undo', index, current })
                : undefined
            }
          >
            {state.editing === index && (
              <SwapPicker
                packageId={pkg.id}
                current={current}
                swaps={state.swaps}
                index={index}
                locale={locale}
                headers={headers}
                onPick={(chosen) => act({ type: 'pick', index, entry: chosen })}
              />
            )}
          </TimeRow>
        ))}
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
