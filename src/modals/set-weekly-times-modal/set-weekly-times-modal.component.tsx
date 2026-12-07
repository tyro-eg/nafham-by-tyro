import { FC, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, Button, CircularProgress, IconButton } from '@mui/material';
import {
  CheckCircleRounded,
  Close,
  EditCalendarRounded,
} from '@mui/icons-material';

import {
  usePackageWeeklyOpenings,
  useSetFirstTimes,
} from '../../hooks/useScheduleChanges';
import { changeErrorMessage } from '../../hooks/useSessionChanges';
import { localTimeZone } from '../../lib/weekly-schedule';
import { WEEKLY_COUNTS } from '../../lib/usual-times';
import {
  canPick,
  groupOpeningsByDay,
  isPicked,
  pickedTimesLabel,
  toPattern,
  togglePick,
  type TutorOpening,
} from '../../modules/buy/pick-times';
import type { Package } from '../../assets/types';

import '../schedule-change-modal/schedule-change-modal.styles.scss';

interface SetWeeklyTimesModalProps {
  packageData: Package;
  handleClose: () => void;
}

/**
 * A package with no weekly times yet: the family picks 1 to 3 of the
 * tutor's open weekly times (any day, shown in the browser's time zone),
 * none running into another, as when buying. They go to the tutor to
 * accept and are kept for the student meanwhile.
 */
const SetWeeklyTimesModal: FC<SetWeeklyTimesModalProps> = ({
  packageData,
  handleClose,
}) => {
  const { t, i18n } = useTranslation();
  const locale = `${i18n.language}-u-nu-latn`;
  const openings = usePackageWeeklyOpenings(packageData.id);
  const send = useSetFirstTimes();
  const [count, setCount] = useState(1);
  const [picked, setPicked] = useState<TutorOpening[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const tutorName = packageData.tutor?.first_name ?? '';
  const list = useMemo(() => openings.data ?? [], [openings.data]);
  const days = useMemo(() => groupOpeningsByDay(list), [list]);

  const dayName = (iso: string) =>
    new Date(iso).toLocaleDateString(locale, { weekday: 'long' });
  const timeOf = (iso: string) =>
    new Date(iso).toLocaleTimeString(locale, {
      hour: 'numeric',
      minute: '2-digit',
    });

  const changeCount = (value: number) => {
    setError(null);
    setCount(value);
    // Fewer times a week: keep the first ones picked
    setPicked((current) => current.slice(0, value));
  };

  const submit = async () => {
    setError(null);
    try {
      await send.mutateAsync({
        packageId: packageData.id,
        pattern: toPattern(picked),
      });
      setSent(true);
    } catch (err) {
      setError(changeErrorMessage(err, t('SESSION_CHANGES.SET_TIMES.ERROR')));
    }
  };

  const header = (
    <header className="weekly-modal__header">
      <div className="weekly-modal__icon">
        <EditCalendarRounded />
      </div>
      <div className="weekly-modal__heading">
        <h4 className="weekly-modal__title">
          {t('SESSION_CHANGES.SET_TIMES.TITLE')}
        </h4>
        <p className="weekly-modal__subtitle">
          {t('SESSION_CHANGES.SET_TIMES.TEXT', {
            course: packageData.grade_subject?.full_course_name ?? '',
            name: tutorName,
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
  );

  if (sent) {
    return (
      <div className="weekly-modal">
        {header}
        <Alert severity="success" icon={<CheckCircleRounded />}>
          <strong>
            {t('SESSION_CHANGES.SET_TIMES.SENT', {
              name: tutorName,
              times: pickedTimesLabel(picked, locale),
            })}
          </strong>
          <br />
          {t('SESSION_CHANGES.SET_TIMES.SENT_TEXT', { name: tutorName })}
        </Alert>
        <footer className="weekly-modal__footer">
          <Button variant="contained" onClick={handleClose}>
            {t('SESSION_CHANGES.SET_TIMES.DONE')}
          </Button>
        </footer>
      </div>
    );
  }

  return (
    <div className="weekly-modal">
      {header}

      <p className="weekly-modal__label">
        {t('SESSION_CHANGES.SET_TIMES.HOW_MANY')}
      </p>
      <div className="weekly-modal__chips">
        {WEEKLY_COUNTS.map((value) => (
          <button
            key={value}
            type="button"
            className={`weekly-modal__chip${count === value ? ' is-selected' : ''}`}
            aria-pressed={count === value}
            onClick={() => changeCount(value)}
          >
            {t('SESSION_CHANGES.SET_TIMES.PER_WEEK', { count: value })}
          </button>
        ))}
      </div>

      <p className="weekly-modal__label">
        {t('SESSION_CHANGES.SET_TIMES.PICKED', {
          count: picked.length,
          max: count,
        })}
      </p>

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
      {openings.isSuccess && list.length === 0 && (
        <Alert severity="info">
          {t('SESSION_CHANGES.SET_TIMES.NONE', { name: tutorName })}
        </Alert>
      )}
      {openings.isSuccess && list.length > 0 && list.length < count && (
        <Alert severity="warning">
          {t('SESSION_CHANGES.SET_TIMES.TOO_FEW', {
            name: tutorName,
            count: list.length,
          })}
        </Alert>
      )}

      {days.length > 0 && (
        <div className="weekly-modal__days">
          {days.map((day) => (
            <div key={day.weekday} className="weekly-modal__day">
              <span className="weekly-modal__day-name">
                {dayName(day.openings[0].next_start)}
              </span>
              <div className="weekly-modal__day-times">
                {day.openings.map((opening) => {
                  const selected = isPicked(picked, opening);
                  const blocked = !canPick(picked, opening, count);
                  return (
                    <button
                      key={`${opening.wday}-${opening.minute_of_day}-${opening.duration_minutes}`}
                      type="button"
                      className={`weekly-modal__time${selected ? ' is-selected' : ''}`}
                      aria-pressed={selected}
                      disabled={blocked}
                      title={blocked ? t('BUY.TIMES.BLOCKED') : undefined}
                      onClick={() => {
                        setError(null);
                        setPicked(togglePick(picked, opening, count));
                      }}
                    >
                      {timeOf(opening.next_start)}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}

      {days.length > 0 && (
        <p className="weekly-modal__hours">
          {t('BUY.WHEN.TIMEZONE', { tz: localTimeZone() })}{' '}
          {t('SESSION_CHANGES.SET_TIMES.AFTER', { name: tutorName })}
        </p>
      )}

      {error && (
        <Alert severity="error" className="weekly-modal__error">
          {error}
        </Alert>
      )}

      <footer className="weekly-modal__footer">
        <Button
          variant="outlined"
          onClick={handleClose}
          disabled={send.isPending}
        >
          {t('SESSION_CHANGES.CLOSE')}
        </Button>
        <Button
          variant="contained"
          onClick={submit}
          disabled={picked.length !== count || send.isPending}
        >
          {t('SESSION_CHANGES.SET_TIMES.SUBMIT', { name: tutorName })}
        </Button>
      </footer>
    </div>
  );
};

export default SetWeeklyTimesModal;
