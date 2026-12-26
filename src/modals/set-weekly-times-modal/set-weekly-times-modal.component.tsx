import { FC, useMemo, useRef, useState, type ReactNode } from 'react';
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
import { MAX_SWAP_TIMES as MOST_TIMES } from '../../lib/weekly-swap';
import {
  inWeekOrder,
  openingKey,
  openingRangeLabel,
  toPattern,
  type TutorOpening,
} from '../../modules/buy/pick-times';
import WeekPlanner from '../../component/week-planner/week-planner.component';
import LostTimes from '../../component/week-planner/lost-times.component';
import { stillOpen } from '../../component/week-planner/week-planner.utils';
import type { Package } from '../../assets/types';

import '../schedule-change-modal/schedule-change-modal.styles.scss';

interface SetWeeklyTimesModalProps {
  packageData: Package;
  handleClose: () => void;
  /** Shown above the buttons (no-room: "None of these times suit me") */
  extra?: ReactNode;
}

/**
 * A package with no weekly times yet: the family picks 1 to 5 of the
 * tutor's open weekly times on a plan of the week (any day, shown in the
 * browser's time zone), none running into another. They go to the tutor to
 * accept and are kept for the student meanwhile.
 */
const SetWeeklyTimesModal: FC<SetWeeklyTimesModalProps> = ({
  packageData,
  handleClose,
  extra,
}) => {
  const { t, i18n } = useTranslation();
  const locale = `${i18n.language}-u-nu-latn`;
  const send = useSetFirstTimes();
  const [chosen, setChosen] = useState<TutorOpening[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  // Once sent, the course has a request waiting and gives no openings
  const openings = usePackageWeeklyOpenings(
    packageData.id,
    send.isIdle || send.isError,
  );
  const tutorName = packageData.tutor?.first_name ?? '';
  const list = useMemo(() => openings.data ?? [], [openings.data]);
  // What was chosen, less what was taken since the list was first read
  const picked =
    sent || !openings.data ? chosen : stillOpen(openings.data, chosen);
  const lost = chosen.filter((time) => !picked.includes(time));

  // A second press before the button is greyed
  const sending = useRef(false);

  const submit = async () => {
    if (sending.current) return;
    sending.current = true;
    setError(null);
    try {
      await send.mutateAsync({
        packageId: packageData.id,
        pattern: toPattern(picked),
      });
      setChosen(picked);
      setSent(true);
    } catch (err) {
      setError(changeErrorMessage(err, t('SESSION_CHANGES.SET_TIMES.ERROR')));
    } finally {
      sending.current = false;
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
            max: MOST_TIMES,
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
      <div className="weekly-modal weekly-modal--sent">
        <CheckCircleRounded className="weekly-modal__sent-icon" />
        <h4 className="weekly-modal__title">
          {t('SESSION_CHANGES.SET_TIMES.SENT_TITLE', { name: tutorName })}
        </h4>
        <ul className="weekly-modal__sent-times">
          {inWeekOrder(picked).map((time) => (
            <li key={openingKey(time)}>{openingRangeLabel(time, locale)}</li>
          ))}
        </ul>
        <p>{t('SESSION_CHANGES.SET_TIMES.SENT_TEXT', { name: tutorName })}</p>
        <Button variant="contained" size="large" onClick={handleClose}>
          {t('SESSION_CHANGES.SET_TIMES.DONE')}
        </Button>
      </div>
    );
  }

  return (
    <div className="weekly-modal weekly-modal--wide">
      {header}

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

      {list.length > 0 && (
        <WeekPlanner
          openings={list}
          picked={picked}
          most={MOST_TIMES}
          hoursLeft={packageData.remaining_hours ?? 0}
          onChange={(next) => {
            setError(null);
            setChosen(next);
          }}
          takenText={(opening) =>
            opening.student_busy
              ? t('SESSION_CHANGES.SET_TIMES.TAKEN', {
                  what: opening.student_busy,
                })
              : null
          }
        >
          <LostTimes lost={lost} />
          <p className="weekly-modal__hours">
            {t('SESSION_CHANGES.SET_TIMES.AFTER', { name: tutorName })}{' '}
            {t('BUY.WHEN.TIMEZONE', { tz: localTimeZone() })}
          </p>
        </WeekPlanner>
      )}

      {extra}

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
          disabled={send.isPending}
        >
          {t('SESSION_CHANGES.CLOSE')}
        </Button>
        <Button
          variant="contained"
          size="large"
          onClick={submit}
          disabled={picked.length === 0 || send.isPending}
        >
          {t('SESSION_CHANGES.SET_TIMES.SUBMIT', { name: tutorName })}
        </Button>
      </footer>
    </div>
  );
};

export default SetWeeklyTimesModal;
