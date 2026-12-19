import { FC, FormEvent, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useQuery } from '@tanstack/react-query';
import {
  Alert,
  Button,
  CircularProgress,
  Skeleton,
  TextField,
} from '@mui/material';
import {
  ArrowForwardRounded,
  CheckCircleRounded,
  EditRounded,
  FormatQuoteRounded,
  HourglassTopRounded,
  MailOutlineRounded,
  RateReviewRounded,
} from '@mui/icons-material';

import { get } from '../../assets/utils/api';
import { useRtlClass } from '../../assets/utils/utils';
import { SessionType } from '../../assets/types';
import { useAppSelector } from '../../redux/store';
import { selectCurrentUser } from '../../redux/user/user.selectors';
import { ALL_CHILDREN } from '../../lib/family-child';
import { queryKeys } from '../../lib/queryKeys';
import { bookingErrorList } from '../../hooks/useSessions';
import {
  useSaveTrialFeedback,
  useSessionTrialFeedback,
  type TrialFeedback,
  type TrialFeedbackDue,
} from '../../hooks/useTrialFeedback';
import { subjectName } from '../dashboard/dashboard.utils';
import { formatSlot } from '../trial/trial.types';
import {
  FOCUS_MAX,
  LESSONS_PER_WEEK,
  LEVELS,
  NOTE_MAX,
  SUMMARY_MAX,
  bookPlanPath,
  draftFromFeedback,
  editableUntil,
  emptyFeedbackDraft,
  feedbackWindowClosed,
  firstName,
  inputFromDraft,
  trialDidNotTakePlace,
  validateDraft,
  type FeedbackDraft,
  type FeedbackField,
} from './trial-feedback.utils';

import '../sessions/dashboard-shell.styles.scss';
import './trial-feedback.styles.scss';

/**
 * /trial-feedback/:sessionId, where the emails lead. The trial's tutor
 * writes the feedback here (and can change it for 2 days); the family
 * reads it and books the plan with that tutor.
 */
const TrialFeedbackPage: FC = () => {
  const { t, i18n } = useTranslation();
  const rtlClass = useRtlClass();
  const locale = `${i18n.language}-u-nu-latn`;
  const sessionId = Number(useParams().sessionId) || 0;
  const query = useSessionTrialFeedback(sessionId);
  /** Just sent: the first time, or a change to it (no new email then) */
  const [saved, setSaved] = useState<'sent' | 'changed' | null>(null);

  const status = (query.error as { response?: { status?: number } } | null)
    ?.response?.status;
  const trial = query.data?.trial;
  const feedback = query.data?.feedback ?? null;
  const writing = !!query.data?.canWrite && !saved;

  return (
    <section className={`trial-fb dashboard-page ${rtlClass}`}>
      <header className="dashboard-header">
        <div className="container dashboard-header__inner">
          <div className="dashboard-header__text">
            <h1 className="dashboard-header__title">
              <RateReviewRounded aria-hidden="true" />
              {trial
                ? t('TRIAL_FEEDBACK.PAGE.TITLE', { name: trial.student_name })
                : t('TRIAL_FEEDBACK.PAGE.TITLE_PLAIN')}
            </h1>
            {trial && <TrialFacts trial={trial} locale={locale} />}
          </div>
        </div>
      </header>

      <div className="container dashboard-page__body">
        {query.isLoading && <Skeleton variant="rounded" height={320} />}

        {query.isError && (
          <div className="trial-fb__card trial-fb__empty">
            <p>
              {status === 404
                ? t('TRIAL_FEEDBACK.PAGE.NOT_FOUND')
                : t('TRIAL_FEEDBACK.PAGE.ERROR')}
            </p>
            {status === 404 ? (
              <Button component={Link} to="/my_sessions" variant="outlined">
                {t('TRIAL_FEEDBACK.PAGE.TO_SESSIONS')}
              </Button>
            ) : (
              <Button variant="outlined" onClick={() => query.refetch()}>
                {t('TRIAL_FEEDBACK.PAGE.RETRY')}
              </Button>
            )}
          </div>
        )}

        {query.data && trial && writing && (
          <FeedbackForm
            sessionId={sessionId}
            trial={trial}
            feedback={feedback}
            locale={locale}
            onSaved={() => setSaved(feedback ? 'changed' : 'sent')}
          />
        )}

        {query.data && saved && (
          <div className="trial-fb__card trial-fb__saved" role="status">
            <CheckCircleRounded
              className="trial-fb__saved-icon"
              aria-hidden="true"
            />
            <h2>
              {saved === 'changed'
                ? t('TRIAL_FEEDBACK.SAVED.CHANGED_TITLE')
                : t('TRIAL_FEEDBACK.SAVED.TITLE')}
            </h2>
            <p>
              {t(
                saved === 'changed'
                  ? 'TRIAL_FEEDBACK.SAVED.CHANGED_TEXT'
                  : 'TRIAL_FEEDBACK.SAVED.TEXT',
                { name: trial?.student_name ?? '' },
              )}
            </p>
            <div className="trial-fb__actions">
              <Button component={Link} to="/dashboard" variant="contained">
                {t('TRIAL_FEEDBACK.SAVED.HOME')}
              </Button>
              {query.data.canWrite && (
                <Button
                  variant="outlined"
                  startIcon={<EditRounded />}
                  onClick={() => setSaved(null)}
                >
                  {t('TRIAL_FEEDBACK.SAVED.EDIT')}
                </Button>
              )}
            </div>
          </div>
        )}

        {query.data && !query.data.canWrite && !saved && feedback && (
          <FeedbackView feedback={feedback} locale={locale} />
        )}

        {query.data && !query.data.canWrite && !saved && !feedback && (
          <NotWrittenYet sessionId={sessionId} trial={trial} />
        )}
      </div>
    </section>
  );
};

const TrialFacts: FC<{ trial: TrialFeedbackDue; locale: string }> = ({
  trial,
  locale,
}) => {
  const { t } = useTranslation();
  return (
    <p className="dashboard-header__subtitle trial-fb__facts" dir="auto">
      <span>{trial.student_name}</span>
      <span aria-hidden="true">·</span>
      <span>{subjectName(trial.course_name) || trial.course_name}</span>
      <span aria-hidden="true">·</span>
      <span>
        {t('TRIAL_FEEDBACK.PAGE.TRIAL_ON', {
          date: formatSlot(trial.trial_at, locale),
        })}
      </span>
    </p>
  );
};

/** The tutor writes the feedback, or changes it while they still may */
const FeedbackForm: FC<{
  sessionId: number;
  trial: TrialFeedbackDue;
  feedback: TrialFeedback | null;
  locale: string;
  onSaved: () => void;
}> = ({ sessionId, trial, feedback, locale, onSaved }) => {
  const { t } = useTranslation();
  const save = useSaveTrialFeedback(sessionId);
  const [draft, setDraft] = useState<FeedbackDraft>(() =>
    feedback ? draftFromFeedback(feedback) : emptyFeedbackDraft(),
  );
  const [tried, setTried] = useState(false);
  const [serverErrors, setServerErrors] = useState<string[]>([]);

  // The saved feedback arrives after a refetch: start from it
  useEffect(() => {
    if (feedback) setDraft(draftFromFeedback(feedback));
  }, [feedback]);

  const errors = validateDraft(draft);
  const shown = (field: FeedbackField) =>
    tried && errors[field]
      ? t(`TRIAL_FEEDBACK.FORM.ERRORS.${errors[field]}`)
      : undefined;
  const set = <K extends keyof FeedbackDraft>(
    key: K,
    value: FeedbackDraft[K],
  ) => setDraft((current) => ({ ...current, [key]: value }));

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setTried(true);
    setServerErrors([]);
    if (Object.keys(errors).length > 0) return;
    try {
      await save.mutateAsync(inputFromDraft(draft));
      onSaved();
    } catch (error) {
      const list = bookingErrorList(error);
      setServerErrors(list.length ? list : [t('TRIAL_FEEDBACK.FORM.FAILED')]);
    }
  };

  const name = trial.student_name;
  const counter = (value: string, max: number) =>
    t('TRIAL_FEEDBACK.FORM.COUNT', { used: value.length, max });

  return (
    <form
      className="trial-fb__card trial-fb__form"
      onSubmit={submit}
      noValidate
    >
      {feedback && (
        <Alert severity="info" icon={<EditRounded fontSize="inherit" />}>
          {t('TRIAL_FEEDBACK.FORM.EDITABLE_UNTIL', {
            date: formatSlot(editableUntil(feedback).toISOString(), locale),
          })}
        </Alert>
      )}
      <Alert
        severity="info"
        icon={<MailOutlineRounded fontSize="inherit" />}
        className="trial-fb__audience"
      >
        {t('TRIAL_FEEDBACK.FORM.AUDIENCE')}
      </Alert>

      <div className="trial-fb__field">
        <label className="trial-fb__label" htmlFor="trial-fb-summary">
          {t('TRIAL_FEEDBACK.FORM.SUMMARY')}
        </label>
        <TextField
          id="trial-fb-summary"
          multiline
          minRows={4}
          fullWidth
          value={draft.summary}
          onChange={(e) => set('summary', e.target.value)}
          placeholder={t('TRIAL_FEEDBACK.FORM.SUMMARY_HINT', { name })}
          error={!!shown('summary')}
          helperText={shown('summary') ?? counter(draft.summary, SUMMARY_MAX)}
          inputProps={{ maxLength: SUMMARY_MAX, dir: 'auto' }}
        />
      </div>

      <fieldset className="trial-fb__field trial-fb__fieldset">
        <legend className="trial-fb__label">
          {t('TRIAL_FEEDBACK.FORM.LEVEL', { name })}
        </legend>
        <div className="trial-fb__levels">
          {LEVELS.map((level) => (
            <label
              key={level}
              className={`trial-fb__level trial-fb__level--${level}${
                draft.level === level ? ' is-on' : ''
              }`}
            >
              <input
                type="radio"
                name="level"
                value={level}
                checked={draft.level === level}
                onChange={() => set('level', level)}
              />
              <span>{t(`TRIAL_FEEDBACK.LEVELS.${level.toUpperCase()}`)}</span>
            </label>
          ))}
        </div>
        {shown('level') && <p className="trial-fb__error">{shown('level')}</p>}
      </fieldset>

      <div className="trial-fb__field">
        <label className="trial-fb__label" htmlFor="trial-fb-focus">
          {t('TRIAL_FEEDBACK.FORM.FOCUS')}
        </label>
        <TextField
          id="trial-fb-focus"
          multiline
          minRows={3}
          fullWidth
          value={draft.focus}
          onChange={(e) => set('focus', e.target.value)}
          placeholder={t('TRIAL_FEEDBACK.FORM.FOCUS_HINT')}
          error={!!shown('focus')}
          helperText={shown('focus') ?? counter(draft.focus, FOCUS_MAX)}
          inputProps={{ maxLength: FOCUS_MAX, dir: 'auto' }}
        />
      </div>

      <fieldset className="trial-fb__field trial-fb__fieldset">
        <legend className="trial-fb__label">
          {t('TRIAL_FEEDBACK.FORM.LESSONS')}
        </legend>
        <div className="trial-fb__lessons">
          {LESSONS_PER_WEEK.map((count) => (
            <label
              key={count}
              className={`trial-fb__lesson${
                draft.lessons_per_week === count ? ' is-on' : ''
              }`}
            >
              <input
                type="radio"
                name="lessons_per_week"
                value={count}
                checked={draft.lessons_per_week === count}
                onChange={() => set('lessons_per_week', count)}
              />
              <span>{count}</span>
            </label>
          ))}
        </div>
        {shown('lessons_per_week') && (
          <p className="trial-fb__error">{shown('lessons_per_week')}</p>
        )}
      </fieldset>

      <div className="trial-fb__field">
        <label className="trial-fb__label" htmlFor="trial-fb-note">
          {t('TRIAL_FEEDBACK.FORM.NOTE')}{' '}
          <span className="trial-fb__optional">
            {t('TRIAL_FEEDBACK.FORM.OPTIONAL')}
          </span>
        </label>
        <TextField
          id="trial-fb-note"
          multiline
          minRows={2}
          fullWidth
          value={draft.note_to_family}
          onChange={(e) => set('note_to_family', e.target.value)}
          placeholder={t('TRIAL_FEEDBACK.FORM.NOTE_HINT')}
          error={!!shown('note_to_family')}
          helperText={
            shown('note_to_family') ?? counter(draft.note_to_family, NOTE_MAX)
          }
          inputProps={{ maxLength: NOTE_MAX, dir: 'auto' }}
        />
      </div>

      {serverErrors.length > 0 && (
        <Alert severity="error">
          {serverErrors.map((message) => (
            <div key={message}>{message}</div>
          ))}
        </Alert>
      )}

      <div className="trial-fb__submit">
        <p className="trial-fb__submit-note">
          <MailOutlineRounded fontSize="inherit" aria-hidden="true" />
          {t('TRIAL_FEEDBACK.FORM.SEND_NOTE')}
        </p>
        <Button
          type="submit"
          variant="contained"
          size="large"
          disabled={save.isPending}
          startIcon={
            save.isPending ? <CircularProgress size={18} /> : undefined
          }
        >
          {feedback
            ? t('TRIAL_FEEDBACK.FORM.SAVE_CHANGES')
            : t('TRIAL_FEEDBACK.FORM.SEND')}
        </Button>
      </div>
    </form>
  );
};

/** The family's view (and the tutor's once it can't be changed) */
const FeedbackView: FC<{ feedback: TrialFeedback; locale: string }> = ({
  feedback,
  locale,
}) => {
  const { t } = useTranslation();
  const user = useAppSelector(selectCurrentUser);
  const tutor = firstName(feedback.tutor_name);
  // Whoever pays books: a parent, or a student on their own
  const canBook =
    user?.type === 'Parent' || (user?.type === 'Student' && !user.family_id);
  const isTutor = user?.type === 'Tutor';

  return (
    <article className="trial-fb__card trial-fb__view">
      <header className="trial-fb__view-head">
        <div>
          <p className="trial-fb__by" dir="auto">
            {t('TRIAL_FEEDBACK.VIEW.BY', {
              tutor: feedback.tutor_name,
              date: formatSlot(feedback.created_at, locale),
            })}
          </p>
          <span
            className={`trial-fb__badge trial-fb__badge--${feedback.level}`}
          >
            {t(`TRIAL_FEEDBACK.LEVELS.${feedback.level.toUpperCase()}`)}
          </span>
        </div>
        <div className="trial-fb__plan">
          <strong>{feedback.lessons_per_week}</strong>
          <span>
            {t('TRIAL_FEEDBACK.VIEW.LESSONS_A_WEEK', {
              count: feedback.lessons_per_week,
            })}
          </span>
        </div>
      </header>

      <section className="trial-fb__block">
        <h2>{t('TRIAL_FEEDBACK.VIEW.SUMMARY')}</h2>
        <p dir="auto">{feedback.summary}</p>
      </section>
      <section className="trial-fb__block">
        <h2>{t('TRIAL_FEEDBACK.VIEW.FOCUS')}</h2>
        <p dir="auto">{feedback.focus}</p>
      </section>
      {feedback.note_to_family && (
        <section className="trial-fb__block trial-fb__note">
          <h2>{t('TRIAL_FEEDBACK.VIEW.NOTE', { tutor })}</h2>
          <p dir="auto">
            <FormatQuoteRounded aria-hidden="true" />
            {feedback.note_to_family}
          </p>
        </section>
      )}

      {canBook && (
        <div className="trial-fb__book">
          <p>
            {t('TRIAL_FEEDBACK.VIEW.BOOK_TEXT', {
              tutor,
              count: feedback.lessons_per_week,
            })}
          </p>
          <Button
            component={Link}
            to={bookPlanPath(feedback)}
            variant="contained"
            size="large"
            endIcon={<ArrowForwardRounded className="sd-flip" />}
          >
            {t('TRIAL_FEEDBACK.VIEW.BOOK', { tutor })}
          </Button>
        </div>
      )}
      {isTutor && (
        <p className="trial-fb__locked">{t('TRIAL_FEEDBACK.VIEW.LOCKED')}</p>
      )}
    </article>
  );
};

/** No feedback yet: who it is waiting for, or none to come (trial not held) */
const NotWrittenYet: FC<{ sessionId: number; trial?: TrialFeedbackDue }> = ({
  sessionId,
  trial,
}) => {
  const { t } = useTranslation();
  const user = useAppSelector(selectCurrentUser);
  const isTutor = user?.type === 'Tutor';
  const isParent = user?.type === 'Parent';
  // The tutor's name and the trial's status are on the session, not on the feedback's answer
  const session = useQuery({
    queryKey: queryKeys.sessions.detail(sessionId),
    queryFn: async () =>
      (
        await get(`/sessions/${sessionId}`, {
          config: isParent ? { headers: { 'X-Child-Id': ALL_CHILDREN } } : {},
        })
      ).data.data as SessionType,
    enabled: sessionId > 0,
    retry: false,
  });
  const tutor = session.data?.tutor?.first_name;
  // Cancelled or missed. Without the session, a tutor who can't write for a
  // trial already started is not told to wait for it to end
  const notHeld = session.data
    ? trialDidNotTakePlace(session.data.status)
    : isTutor &&
      session.isError &&
      !!trial?.trial_at &&
      new Date(trial.trial_at).getTime() < Date.now();
  // Held, but longer ago than feedback may be written: none is coming
  const tooLate =
    isTutor &&
    !notHeld &&
    feedbackWindowClosed(session.data?.end_time ?? trial?.trial_at);

  return (
    <div className="trial-fb__card trial-fb__empty">
      <HourglassTopRounded
        className="trial-fb__empty-icon"
        aria-hidden="true"
      />
      <p>
        {notHeld
          ? t('TRIAL_FEEDBACK.WAITING.NOT_HELD')
          : tooLate
            ? t('TRIAL_FEEDBACK.WAITING.TUTOR_CLOSED')
            : isTutor
              ? t('TRIAL_FEEDBACK.WAITING.TUTOR')
              : tutor
                ? t('TRIAL_FEEDBACK.WAITING.FAMILY', { tutor })
                : t('TRIAL_FEEDBACK.WAITING.FAMILY_PLAIN')}
      </p>
      {!isTutor && !notHeld && (
        <p className="trial-fb__muted">{t('TRIAL_FEEDBACK.WAITING.EMAIL')}</p>
      )}
      <Button component={Link} to="/my_sessions" variant="outlined">
        {t('TRIAL_FEEDBACK.PAGE.TO_SESSIONS')}
      </Button>
    </div>
  );
};

export default TrialFeedbackPage;
