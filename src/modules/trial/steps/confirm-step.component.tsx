import { ChangeEvent, FC, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Alert,
  Button,
  Chip,
  CircularProgress,
  Dialog,
  TextField,
} from '@mui/material';
import {
  ArrowBackRounded,
  AttachFileRounded,
  CardGiftcardRounded,
  Close,
  EventRounded,
  LockOutlined,
  MenuBookRounded,
} from '@mui/icons-material';

import type { GradeSubject } from '../../../assets/types';
import {
  MAX_TRIAL_FILES,
  useCreateTrialRequest,
  type ExamBoardOption,
  type TrialDispatch,
  type TrialRequest,
  type TrialTutor,
} from '../../../hooks/useTrial';
import { bookingErrorList } from '../../../hooks/useSessions';
import { ACCEPTED_FILES, tooBig } from '../../../hooks/useMaterials';
import { formatFileSize } from '../../homework/homework.utils';
import { trackFunnel } from '../../../lib/funnel';
import RegisterModal from '../../../modals/register-modal/register-modal.component';
import LoginModal from '../../../modals/login-modal/login-modal.component';
import {
  clearAutoSend,
  formatSlot,
  localTimeZone,
  markAutoSend,
  takeAutoSend,
} from '../trial.types';
import store from '../../../redux/store';
import { DISPATCH_UI } from '../dispatch-ui';
import { withClock } from '../../../lib/clock-names';

interface ConfirmStepProps {
  course?: GradeSubject;
  examBoard?: ExamBoardOption;
  dispatch?: TrialDispatch;
  /** The picked tutor, for a direct request */
  tutor?: TrialTutor;
  startTime?: string;
  /** The time is one of the tutor's published slots */
  onCalendar: boolean;
  loading: boolean;
  note: string;
  onNote: (value: string) => void;
  guardianPhone: string;
  onGuardianPhone: (value: string) => void;
  /** Out of free trials: the request goes to our team, with an optional reason */
  exception?: boolean;
  exceptionReason?: string;
  onExceptionReason?: (value: string) => void;
  /** An approved extra trial nobody took, picked again: keeps the approval */
  replacingId?: number;
  signedIn: boolean;
  /** A parent's pick: the child the trial is for */
  childId?: number;
  /** A parent books for a child: nothing is sent until one is picked */
  needsChild?: boolean;
  onBack: () => void;
  onSent: (request: TrialRequest) => void;
}

const SLOT_MINUTES = 30;
const NOTE_LENGTH = 1000;

/**
 * The summary, a note for the instructor, files they may want to see (a
 * worksheet, a photo of a question), an optional parent's phone, and the
 * request itself. A visitor creates an account (or signs in) first;
 * the auth modals bring them back here, the draft is restored, and the
 * request goes out on its own: they already said "book" once.
 */
const ConfirmStep: FC<ConfirmStepProps> = ({
  course,
  examBoard,
  dispatch,
  tutor,
  startTime,
  onCalendar,
  loading,
  note,
  onNote,
  guardianPhone,
  onGuardianPhone,
  exception = false,
  exceptionReason = '',
  onExceptionReason,
  replacingId,
  signedIn,
  childId,
  needsChild = false,
  onBack,
  onSent,
}) => {
  const { t, i18n } = useTranslation();
  const locale = `${i18n.language}-u-nu-latn`;
  const createRequest = useCreateTrialRequest();
  const [errors, setErrors] = useState<string[]>([]);
  const [auth, setAuth] = useState<'register' | 'login' | null>(null);
  // Kept here only: a page reload (signing up) starts the files afresh
  const [files, setFiles] = useState<File[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const addFiles = (event: ChangeEvent<HTMLInputElement>) => {
    const picked = Array.from(event.target.files ?? []);
    if (picked.length) setFiles((prev) => [...prev, ...picked]);
    event.target.value = '';
  };
  const bigFiles = files.filter(tooBig);
  const tooManyFiles = files.length > MAX_TRIAL_FILES;
  const filesOk = !bigFiles.length && !tooManyFiles;

  const complete =
    !!course && !!startTime && !!dispatch && (dispatch !== 'direct' || !!tutor);

  const send = async () => {
    if (!course || !startTime || !dispatch || !filesOk) return;
    setErrors([]);
    trackFunnel('trial_submitted', { dispatch, on_calendar: onCalendar });
    try {
      const request = await createRequest.mutateAsync({
        grade_subject_id: course.id,
        exam_board_id: examBoard?.id,
        start_time: startTime,
        time_zone: localTimeZone(),
        dispatch,
        tutor_id: dispatch === 'direct' ? tutor?.id : undefined,
        note: note.trim() || undefined,
        guardian_phone: guardianPhone.trim() || undefined,
        files,
        replacing_id: replacingId,
        ...(exception
          ? {
              exception: true,
              exception_reason: exceptionReason.trim() || undefined,
            }
          : {}),
        childId,
      });
      onSent(request);
    } catch (err) {
      const reasons = bookingErrorList(err);
      setErrors(reasons.length ? reasons : [t('TRIAL.ERROR')]);
    }
  };

  // Back from creating an account or logging in at this step: book now.
  // Not for a parent: a guest's draft names no child, so they pick one and
  // read the summary again before anything is sent.
  const canAutoSend = signedIn && !loading && complete;
  const autoSent = useRef(false);
  useEffect(() => {
    if (!canAutoSend || autoSent.current) return;
    if (!takeAutoSend() || needsChild) return;
    autoSent.current = true;
    void send();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canAutoSend]);

  // Closed without signing in: they did not go through with it, so a later
  // sign-in elsewhere must not book this on its own. The store is read
  // directly because the form closes itself the moment sign-in succeeds,
  // before this component has re-rendered as signed in.
  const closeAuth = () => {
    if (!store.getState().user.currentUser) clearAutoSend();
    setAuth(null);
  };

  const openAuth = (which: 'register' | 'login') => {
    trackFunnel('signup_started', { from: 'trial', kind: which });
    markAutoSend();
    setAuth(which);
  };

  if (loading) {
    return (
      <div className="trial__loading">
        <CircularProgress size={28} />
      </div>
    );
  }

  // The tutor is no longer listed for that window, or the draft is incomplete
  if (!course || !startTime || !dispatch || (dispatch === 'direct' && !tutor)) {
    return (
      <div className="trial__step">
        <Alert severity="info">{t('TRIAL.CONFIRM.MISSING')}</Alert>
        <div className="trial__actions">
          <Button
            className="trial__back"
            variant="outlined"
            startIcon={<ArrowBackRounded />}
            onClick={onBack}
          >
            {t('TRIAL.ACTIONS.BACK')}
          </Button>
        </div>
      </div>
    );
  }

  const tutorName = tutor
    ? `${tutor.first_name} ${tutor.last_name}`.trim()
    : '';
  const dispatchUi = DISPATCH_UI[dispatch];
  const DispatchIcon = dispatchUi.Icon;
  const how =
    dispatch === 'fastest'
      ? t('TRIAL.CONFIRM.HOW_FASTEST')
      : dispatch === 'best_match'
        ? t('TRIAL.CONFIRM.HOW_BEST')
        : onCalendar
          ? t('TRIAL.CONFIRM.HOW_DIRECT', { name: tutor?.first_name })
          : t('TRIAL.CONFIRM.HOW_ASK', { name: tutor?.first_name });

  const rows = [
    {
      icon: <MenuBookRounded />,
      label: t('TRIAL.CONFIRM.COURSE'),
      value: examBoard
        ? `${course.full_course_name} · ${examBoard.name}`
        : course.full_course_name,
    },
    {
      icon: <DispatchIcon />,
      label: t('TRIAL.CONFIRM.TUTOR'),
      value: dispatchUi.label ? t(dispatchUi.label) : tutorName,
    },
    {
      icon: <EventRounded />,
      label: t('TRIAL.CONFIRM.WHEN'),
      value: `${withClock(formatSlot(startTime, locale), locale)} · ${t('TRIAL.CONFIRM.DURATION', { minutes: SLOT_MINUTES })}`,
    },
  ];

  return (
    <div className="trial__step">
      <h2 className="trial__step-title">{t('TRIAL.CONFIRM.TITLE')}</h2>

      <div className="trial-receipt">
        <div className="trial-receipt__badge">
          <CardGiftcardRounded />
          <span>{t('TRIAL.CONFIRM.FREE')}</span>
        </div>
        <ul className="trial-receipt__rows">
          {rows.map((row) => (
            <li key={row.label} className="trial-receipt__row">
              <span className="trial-receipt__icon">{row.icon}</span>
              <span className="trial-receipt__text">
                <span className="trial-receipt__label">{row.label}</span>
                <span className="trial-receipt__value">{row.value}</span>
              </span>
            </li>
          ))}
        </ul>
        <p className="trial-receipt__how">{how}</p>
      </div>

      <TextField
        className="trial__guardian"
        fullWidth
        multiline
        minRows={2}
        label={t('TRIAL.CONFIRM.NOTE')}
        helperText={t('TRIAL.CONFIRM.NOTE_HINT')}
        value={note}
        onChange={(event) => onNote(event.target.value)}
        inputProps={{ maxLength: NOTE_LENGTH, dir: 'auto' }}
      />

      <div className="trial__files">
        <span className="trial__files-label">{t('TRIAL.CONFIRM.FILES')}</span>
        <input
          ref={fileInputRef}
          type="file"
          multiple
          hidden
          accept={ACCEPTED_FILES}
          onChange={addFiles}
          data-testid="trial-file-input"
        />
        <div className="trial__files-list">
          {files.map((file, index) => (
            <Chip
              key={`${file.name}-${index}`}
              label={`${file.name} · ${formatFileSize(file.size)}`}
              color={tooBig(file) ? 'error' : 'default'}
              size="small"
              onDelete={() =>
                setFiles((prev) => prev.filter((_, i) => i !== index))
              }
              deleteIcon={<Close aria-label={t('TRIAL.CONFIRM.FILE_REMOVE')} />}
            />
          ))}
          <Button
            size="small"
            variant="outlined"
            startIcon={<AttachFileRounded />}
            onClick={() => fileInputRef.current?.click()}
          >
            {t('TRIAL.CONFIRM.FILES_ADD')}
          </Button>
        </div>
        <p className="trial__files-hint">
          {t('TRIAL.CONFIRM.FILES_HINT', { count: MAX_TRIAL_FILES })}
        </p>
        {bigFiles.length > 0 && (
          <Alert severity="warning">
            {t('TRIAL.CONFIRM.FILES_TOO_BIG', {
              names: bigFiles.map((file) => file.name).join(', '),
            })}
          </Alert>
        )}
        {tooManyFiles && (
          <Alert severity="warning">
            {t('TRIAL.CONFIRM.FILES_TOO_MANY', { count: MAX_TRIAL_FILES })}
          </Alert>
        )}
      </div>
      {exception && (
        <TextField
          className="trial__guardian"
          fullWidth
          multiline
          minRows={2}
          label={t('TRIAL.EXCEPTION.REASON')}
          helperText={t('TRIAL.EXCEPTION.REASON_HINT')}
          value={exceptionReason}
          onChange={(event) => onExceptionReason?.(event.target.value)}
          inputProps={{ maxLength: NOTE_LENGTH, dir: 'auto' }}
        />
      )}

      {/* A parent booking for their child is the parent: no parent's phone */}
      {childId === undefined && (
        <TextField
          className="trial__guardian"
          type="tel"
          fullWidth
          label={t('TRIAL.CONFIRM.GUARDIAN_PHONE')}
          helperText={t('TRIAL.CONFIRM.GUARDIAN_HINT')}
          placeholder="+20 10 1234 5678"
          value={guardianPhone}
          onChange={(event) => onGuardianPhone(event.target.value)}
          inputProps={{ maxLength: 20, dir: 'ltr' }}
        />
      )}

      {errors.length > 0 && (
        <Alert severity="error">
          {errors.length === 1 ? (
            errors[0]
          ) : (
            <ul className="trial__errors">
              {errors.map((reason) => (
                <li key={reason}>{reason}</li>
              ))}
            </ul>
          )}
        </Alert>
      )}

      {!signedIn && (
        <p className="trial__notice">
          <LockOutlined />
          {t('TRIAL.CONFIRM.VISITOR')}
        </p>
      )}

      <div className="trial__actions">
        <Button
          className="trial__back"
          variant="outlined"
          startIcon={<ArrowBackRounded />}
          onClick={onBack}
        >
          {t('TRIAL.ACTIONS.BACK')}
        </Button>
        {signedIn ? (
          <Button
            className="trial__cta trial__cta--gold"
            variant="contained"
            startIcon={<CardGiftcardRounded />}
            disabled={createRequest.isPending || !filesOk}
            onClick={send}
          >
            {createRequest.isPending
              ? t('TRIAL.CONFIRM.BOOKING')
              : t(exception ? 'TRIAL.EXCEPTION.SEND' : 'TRIAL.CONFIRM.BOOK')}
          </Button>
        ) : (
          <>
            <Button
              className="trial__link"
              variant="text"
              onClick={() => openAuth('login')}
            >
              {t('TRIAL.CONFIRM.LOGIN')}
            </Button>
            <Button
              className="trial__cta trial__cta--gold"
              variant="contained"
              onClick={() => openAuth('register')}
            >
              {t('TRIAL.CONFIRM.REGISTER')}
            </Button>
          </>
        )}
      </div>

      <Dialog
        open={auth === 'register'}
        onClose={closeAuth}
        maxWidth="sm"
        fullWidth
      >
        <RegisterModal
          onClose={closeAuth}
          openLoginModal={() => setAuth('login')}
          modalData={{ returnTo: '/trial' }}
        />
      </Dialog>
      <Dialog
        open={auth === 'login'}
        onClose={closeAuth}
        maxWidth="sm"
        fullWidth
      >
        <LoginModal
          onClose={closeAuth}
          openRegisterModal={() => setAuth('register')}
          modalData={{ returnTo: '/trial' }}
        />
      </Dialog>
    </div>
  );
};

export default ConfirmStep;
