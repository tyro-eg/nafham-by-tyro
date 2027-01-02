import { FC, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Alert,
  Button,
  CircularProgress,
  IconButton,
  TextField,
} from '@mui/material';
import { Close, EventRepeatRounded } from '@mui/icons-material';

import {
  useProposeScheduleChange,
  useChangeOpenings,
} from '../../hooks/useScheduleChanges';
import type { WeeklyEntry } from '../../hooks/useFreezes';
import {
  firstChangeDay,
  lastChangeDay,
  suggestedChangeDay,
} from '../../lib/weekly-swap';
import { changeErrorMessage } from '../../hooks/useSessionChanges';
import { localTimeZone } from '../../modules/trial/trial.types';
import {
  lengthLabel,
  toPattern,
  weeklyHoursPicked,
  type TutorOpening,
} from '../../modules/buy/pick-times';
import WeekPlanner from '../../component/week-planner/week-planner.component';
import LostTimes from '../../component/week-planner/lost-times.component';
import { stillOpen } from '../../component/week-planner/week-planner.utils';
import type { Package } from '../../assets/types';
import {
  changeProblem,
  currentTimes,
  hoursChange,
  mostTimes,
  openingLength,
  timesToPick,
} from './change-times';

import ClockNote from '../../component/clock-note/clock-note.component';
import './schedule-change-modal.styles.scss';

interface ScheduleChangeModalProps {
  packageData: Package;
  handleClose: () => void;
}

const NOTE_LENGTH = 500;

/**
 * Propose new weekly times for a package: the current ones, to drop, swap
 * for others the tutor is open for every week, or make longer or shorter,
 * and days to add; the first day they apply, a note. The other side approves
 * and the future lessons move, their hours spread over the new times.
 */
const ScheduleChangeModal: FC<ScheduleChangeModalProps> = ({
  packageData,
  handleClose,
}) => {
  const { t } = useTranslation();
  const propose = useProposeScheduleChange();
  // As they were when the window opened: a refetch does not change the picks
  const [current] = useState<WeeklyEntry[]>(packageData.usual_times ?? []);
  const [chosen, setChosen] = useState<TutorOpening[]>(currentTimes(current));
  const [effectiveFrom, setEffectiveFrom] = useState(suggestedChangeDay());
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);
  // The package's own list: it leaves out what the proposal is refused for
  const openings = useChangeOpenings(packageData.id, openingLength(current));
  const list = useMemo(
    () => timesToPick(openings.data ?? [], current),
    [openings.data, current],
  );
  // What was chosen, less what was taken since the list was first read
  const picked = openings.data ? stillOpen(list, chosen) : chosen;
  const lost = chosen.filter((time) => !picked.includes(time));
  const max = mostTimes(current);
  const problem = changeProblem(picked, current);
  const hours = hoursChange(picked, current);

  // A second press before the button is greyed
  const sending = useRef(false);

  const submit = async () => {
    if (sending.current) return;
    sending.current = true;
    setError(null);
    try {
      await propose.mutateAsync({
        packageId: packageData.id,
        pattern: toPattern(picked),
        effective_from: effectiveFrom,
        time_zone: localTimeZone(),
        note,
      });
      handleClose();
    } catch (err) {
      setError(changeErrorMessage(err, t('SESSION_CHANGES.WEEKLY.ERROR')));
    } finally {
      sending.current = false;
    }
  };

  return (
    <div className="weekly-modal weekly-modal--wide">
      <header className="weekly-modal__header">
        <div className="weekly-modal__icon">
          <EventRepeatRounded />
        </div>
        <div className="weekly-modal__heading">
          <h4 className="weekly-modal__title">
            {t('SESSION_CHANGES.WEEKLY.TITLE')}
          </h4>
          <p className="weekly-modal__subtitle">
            {t('SESSION_CHANGES.WEEKLY.TEXT', {
              course: packageData.grade_subject.full_course_name,
            })}
          </p>
        </div>
        <IconButton
          aria-label={t('SESSION_CHANGES.CLOSE')}
          className="weekly-modal__close"
          onClick={handleClose}
        >
          <Close />
        </IconButton>
      </header>

      {openings.isLoading && (
        <div className="weekly-modal__loading">
          <CircularProgress size={28} />
        </div>
      )}
      {openings.isError && (
        <Alert severity="error">
          {t('SESSION_CHANGES.WEEKLY.ERROR_LOADING')}
        </Alert>
      )}
      {openings.isSuccess && openings.data.length === 0 && (
        <Alert severity="info">{t('SESSION_CHANGES.WEEKLY.NO_TIMES')}</Alert>
      )}

      {openings.isSuccess && <ClockNote line fixed />}
      {openings.isSuccess && (
        <WeekPlanner
          openings={list}
          picked={picked}
          most={max}
          onChange={(next) => {
            setError(null);
            setChosen(next);
          }}
        >
          <LostTimes lost={lost} />
          {hours && (
            <Alert severity="info">
              {t(`SESSION_CHANGES.WEEKLY.HOURS_${hours}`, {
                now: lengthLabel(weeklyHoursPicked(current) * 60, t),
                next: lengthLabel(weeklyHoursPicked(picked) * 60, t),
              })}
            </Alert>
          )}
          <TextField
            className="weekly-modal__from"
            size="small"
            type="date"
            label={t('SESSION_CHANGES.WEEKLY.FROM')}
            value={effectiveFrom}
            onChange={(event) => setEffectiveFrom(event.target.value)}
            inputProps={{ min: firstChangeDay(), max: lastChangeDay() }}
            InputLabelProps={{ shrink: true }}
          />

          <TextField
            size="small"
            fullWidth
            multiline
            minRows={2}
            label={t('SESSION_CHANGES.WEEKLY.NOTE')}
            value={note}
            onChange={(event) =>
              setNote(event.target.value.slice(0, NOTE_LENGTH))
            }
            inputProps={{ maxLength: NOTE_LENGTH, dir: 'auto' }}
          />
        </WeekPlanner>
      )}

      <footer className="weekly-modal__footer weekly-modal__footer--stay">
        {error && lost.length === 0 && (
          <Alert severity="error" className="weekly-modal__footer-error">
            {error}
          </Alert>
        )}
        <Button
          variant="outlined"
          size="large"
          onClick={handleClose}
          disabled={propose.isPending}
        >
          {t('SESSION_CHANGES.CLOSE')}
        </Button>
        <Button
          variant="contained"
          size="large"
          onClick={submit}
          disabled={!!problem || !effectiveFrom || propose.isPending}
        >
          {t('SESSION_CHANGES.WEEKLY.SUBMIT')}
        </Button>
      </footer>
    </div>
  );
};

export default ScheduleChangeModal;
