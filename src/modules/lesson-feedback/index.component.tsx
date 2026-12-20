import { FC, FormEvent, useEffect, useRef, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  Alert,
  Button,
  Chip,
  CircularProgress,
  FormControlLabel,
  Skeleton,
  Switch,
  TextField,
} from '@mui/material';
import {
  AutoAwesomeRounded,
  CheckCircleRounded,
  EditRounded,
  FormatQuoteRounded,
  HourglassTopRounded,
  LockOutlined,
  MailOutlineRounded,
  StarBorderRounded,
  StarRounded,
  TrendingUpRounded,
} from '@mui/icons-material';

import { useRtlClass } from '../../assets/utils/utils';
import { useAppSelector } from '../../redux/store';
import { selectCurrentUser } from '../../redux/user/user.selectors';
import { bookingErrorList } from '../../hooks/useSessions';
import {
  useFeedbackRound,
  useRateLessons,
  useSendReport,
  type FeedbackRound,
  type ProgressReport,
  type RoundFacts,
} from '../../hooks/useLessonFeedback';
import { subjectName } from '../dashboard/dashboard.utils';
import { formatSlot } from '../trial/trial.types';
import {
  COMMENT_MAX,
  NOTE_MAX,
  PROGRESS,
  STARS,
  TAGS,
  TEXT_MAX,
  editableUntil,
  emptyRating,
  firstName,
  formFromRound,
  inputFromForm,
  ratingError,
  reviewFromForm,
  startsFromDraft,
  suggestsCall,
  toggleTag,
  validateReport,
  wantsRating,
  type RatingForm,
  type ReportField,
  type ReportForm,
} from './lesson-feedback.utils';

import '../sessions/dashboard-shell.styles.scss';
import '../trial-feedback/trial-feedback.styles.scss';
import './lesson-feedback.styles.scss';

const shortDate = (iso: string, locale: string) =>
  new Date(iso).toLocaleDateString(locale, { day: 'numeric', month: 'short' });

/**
 * /progress-reports/:id, where the emails and chat notices lead. After every
 * 4 lessons the tutor writes a progress report here (and can correct it for
 * 2 days); the family reads it and rates the lessons. The rating goes to
 * Nafham, never to the tutor. ?rate=1 brings the rating card into view.
 */
const LessonFeedbackPage: FC = () => {
  const { t, i18n } = useTranslation();
  const rtlClass = useRtlClass();
  const locale = `${i18n.language}-u-nu-latn`;
  const id = Number(useParams().id) || 0;
  const query = useFeedbackRound(id);
  const user = useAppSelector(selectCurrentUser);
  const isTutor = user?.type === 'Tutor';
  /** Just sent: the first time, or a correction (no new email then) */
  const [saved, setSaved] = useState<'sent' | 'changed' | null>(null);

  const status = (query.error as { response?: { status?: number } } | null)
    ?.response?.status;
  const round = query.data;
  const writing = !!round?.can_write && !saved;

  return (
    <section className={`trial-fb lesson-fb dashboard-page ${rtlClass}`}>
      <header className="dashboard-header">
        <div className="container dashboard-header__inner">
          <div className="dashboard-header__text">
            <h1 className="dashboard-header__title">
              <TrendingUpRounded aria-hidden="true" />
              {round
                ? t('LESSON_FEEDBACK.PAGE.TITLE', { name: round.student_name })
                : t('LESSON_FEEDBACK.PAGE.TITLE_PLAIN')}
            </h1>
            {round && (
              <p
                className="dashboard-header__subtitle trial-fb__facts"
                dir="auto"
              >
                <span>
                  {subjectName(round.course_name) || round.course_name}
                </span>
                <span aria-hidden="true">·</span>
                <span>{round.tutor_name}</span>
                <span aria-hidden="true">·</span>
                <span>
                  {t('LESSON_FEEDBACK.PAGE.LESSONS', {
                    count: round.lessons_count,
                  })}
                </span>
              </p>
            )}
          </div>
        </div>
      </header>

      <div className="container dashboard-page__body">
        {query.isLoading && <Skeleton variant="rounded" height={320} />}

        {query.isError && (
          <div className="trial-fb__card trial-fb__empty">
            <p>
              {status === 404
                ? t('LESSON_FEEDBACK.PAGE.NOT_FOUND')
                : t('LESSON_FEEDBACK.PAGE.ERROR')}
            </p>
            {status === 404 ? (
              <Button component={Link} to="/dashboard" variant="outlined">
                {t('LESSON_FEEDBACK.PAGE.HOME')}
              </Button>
            ) : (
              <Button variant="outlined" onClick={() => query.refetch()}>
                {t('LESSON_FEEDBACK.PAGE.RETRY')}
              </Button>
            )}
          </div>
        )}

        {round?.facts && <FactsCard facts={round.facts} locale={locale} />}

        {round && writing && (
          <ReportFormCard
            round={round}
            locale={locale}
            onSaved={() => setSaved(round.report ? 'changed' : 'sent')}
          />
        )}

        {round && saved && (
          <div className="trial-fb__card trial-fb__saved" role="status">
            <CheckCircleRounded
              className="trial-fb__saved-icon"
              aria-hidden="true"
            />
            <h2>
              {saved === 'changed'
                ? t('LESSON_FEEDBACK.SAVED.CHANGED_TITLE')
                : t('LESSON_FEEDBACK.SAVED.TITLE')}
            </h2>
            <p>
              {t(
                saved === 'changed'
                  ? 'LESSON_FEEDBACK.SAVED.CHANGED_TEXT'
                  : 'LESSON_FEEDBACK.SAVED.TEXT',
                { name: round.student_name },
              )}
            </p>
            <div className="trial-fb__actions">
              <Button component={Link} to="/dashboard" variant="contained">
                {t('LESSON_FEEDBACK.PAGE.HOME')}
              </Button>
              {round.can_write && (
                <Button
                  variant="outlined"
                  startIcon={<EditRounded />}
                  onClick={() => setSaved(null)}
                >
                  {t('LESSON_FEEDBACK.SAVED.EDIT')}
                </Button>
              )}
            </div>
          </div>
        )}

        {round && !writing && !saved && round.report && (
          <ReportView
            round={round}
            report={round.report}
            locale={locale}
            isTutor={isTutor}
          />
        )}

        {round && !writing && !saved && !round.report && (
          <div className="trial-fb__card trial-fb__empty">
            <HourglassTopRounded
              className="trial-fb__empty-icon"
              aria-hidden="true"
            />
            <p>
              {isTutor
                ? t('LESSON_FEEDBACK.WAITING.TUTOR_CLOSED')
                : t('LESSON_FEEDBACK.WAITING.FAMILY', {
                    tutor: firstName(round.tutor_name),
                  })}
            </p>
          </div>
        )}

        {round && !isTutor && <RatingSection round={round} locale={locale} />}
      </div>
    </section>
  );
};

/** What the records say: the lessons held, the ones that weren't, homework */
const FactsCard: FC<{ facts: RoundFacts; locale: string }> = ({
  facts,
  locale,
}) => {
  const { t } = useTranslation();
  return (
    <div className="trial-fb__card lesson-fb__facts">
      <div className="lesson-fb__fact">
        <strong>{facts.lessons_held}</strong>
        <span>
          {t('LESSON_FEEDBACK.FACTS.HELD', { count: facts.lessons_held })}
        </span>
        <small dir="auto">
          {facts.lesson_dates
            .map((date) => shortDate(date, locale))
            .join(' · ')}
        </small>
      </div>
      <div className="lesson-fb__fact">
        <strong>{facts.cancelled + facts.missed}</strong>
        <span>{t('LESSON_FEEDBACK.FACTS.NOT_HELD')}</span>
        {facts.cancelled + facts.missed > 0 && (
          <small>
            {t('LESSON_FEEDBACK.FACTS.NOT_HELD_DETAIL', {
              cancelled: facts.cancelled,
              missed: facts.missed,
            })}
          </small>
        )}
      </div>
      <div className="lesson-fb__fact">
        <strong>
          {facts.homework_set > 0
            ? `${facts.homework_handed_in}/${facts.homework_set}`
            : '–'}
        </strong>
        <span>{t('LESSON_FEEDBACK.FACTS.HOMEWORK')}</span>
      </div>
    </div>
  );
};

/** The tutor writes the report from the draft, or corrects it while they may */
const ReportFormCard: FC<{
  round: FeedbackRound;
  locale: string;
  onSaved: () => void;
}> = ({ round, locale, onSaved }) => {
  const { t } = useTranslation();
  const send = useSendReport(round.id);
  const [form, setForm] = useState<ReportForm>(() => formFromRound(round));
  const [tried, setTried] = useState(false);
  const [serverErrors, setServerErrors] = useState<string[]>([]);
  const fromDraft = startsFromDraft(round);

  // The sent report arrives after a refetch: start from it
  useEffect(() => {
    if (round.report) setForm(formFromRound(round));
  }, [round]);

  const errors = validateReport(form);
  const shown = (field: ReportField) =>
    tried && errors[field]
      ? t(`LESSON_FEEDBACK.FORM.ERRORS.${errors[field]}`)
      : undefined;
  const set = <K extends keyof ReportForm>(key: K, value: ReportForm[K]) =>
    setForm((current) => ({ ...current, [key]: value }));
  const counter = (value: string, max: number) =>
    t('LESSON_FEEDBACK.FORM.COUNT', { used: value.length, max });

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setTried(true);
    setServerErrors([]);
    if (Object.keys(errors).length > 0) return;
    try {
      await send.mutateAsync(inputFromForm(form));
      onSaved();
    } catch (error) {
      const list = bookingErrorList(error);
      setServerErrors(list.length ? list : [t('LESSON_FEEDBACK.FORM.FAILED')]);
    }
  };

  const name = round.student_name;
  const text = (
    field: 'covered' | 'strengths' | 'focus' | 'note_to_family',
    rows: number,
  ) => {
    const max = field === 'note_to_family' ? NOTE_MAX : TEXT_MAX;
    const key = field.toUpperCase();
    return (
      <div className="trial-fb__field">
        <label className="trial-fb__label" htmlFor={`lesson-fb-${field}`}>
          {t(`LESSON_FEEDBACK.FORM.${key}`, { name })}{' '}
          {field === 'note_to_family' && (
            <span className="trial-fb__optional">
              {t('LESSON_FEEDBACK.FORM.OPTIONAL')}
            </span>
          )}
        </label>
        <TextField
          id={`lesson-fb-${field}`}
          multiline
          minRows={rows}
          fullWidth
          value={form[field]}
          onChange={(e) => set(field, e.target.value)}
          placeholder={t(`LESSON_FEEDBACK.FORM.${key}_HINT`, { name })}
          error={!!shown(field)}
          helperText={shown(field) ?? counter(form[field], max)}
          inputProps={{ maxLength: max, dir: 'auto' }}
        />
      </div>
    );
  };

  return (
    <form
      className="trial-fb__card trial-fb__form"
      onSubmit={submit}
      noValidate
    >
      {round.report && (
        <Alert severity="info" icon={<EditRounded fontSize="inherit" />}>
          {t('LESSON_FEEDBACK.FORM.EDITABLE_UNTIL', {
            date: formatSlot(
              editableUntil(round.report.created_at).toISOString(),
              locale,
            ),
          })}
        </Alert>
      )}
      {fromDraft && (
        <Alert
          severity="success"
          icon={<AutoAwesomeRounded fontSize="inherit" />}
        >
          {t('LESSON_FEEDBACK.FORM.FROM_DRAFT')}
        </Alert>
      )}
      <Alert
        severity="info"
        icon={<MailOutlineRounded fontSize="inherit" />}
        className="trial-fb__audience"
      >
        {t('LESSON_FEEDBACK.FORM.AUDIENCE')}
      </Alert>

      <fieldset className="trial-fb__field trial-fb__fieldset">
        <legend className="trial-fb__label">
          {t('LESSON_FEEDBACK.FORM.PROGRESS', { name })}
        </legend>
        <div className="trial-fb__levels">
          {PROGRESS.map((progress) => (
            <label
              key={progress}
              className={`trial-fb__level lesson-fb__progress--${progress}${
                form.progress === progress ? ' is-on' : ''
              }`}
            >
              <input
                type="radio"
                name="progress"
                value={progress}
                checked={form.progress === progress}
                onChange={() => set('progress', progress)}
              />
              <span>
                {t(`LESSON_FEEDBACK.PROGRESS.${progress.toUpperCase()}`)}
              </span>
            </label>
          ))}
        </div>
        {shown('progress') && (
          <p className="trial-fb__error">{shown('progress')}</p>
        )}
      </fieldset>

      {text('covered', 3)}
      {text('strengths', 2)}
      {text('focus', 3)}
      {text('note_to_family', 2)}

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
          {t('LESSON_FEEDBACK.FORM.SEND_NOTE')}
        </p>
        <Button
          type="submit"
          variant="contained"
          size="large"
          disabled={send.isPending}
          startIcon={
            send.isPending ? <CircularProgress size={18} /> : undefined
          }
        >
          {round.report
            ? t('LESSON_FEEDBACK.FORM.SAVE_CHANGES')
            : t('LESSON_FEEDBACK.FORM.SEND')}
        </Button>
      </div>
    </form>
  );
};

/** The family's view, and the tutor's once it can no longer be changed */
const ReportView: FC<{
  round: FeedbackRound;
  report: ProgressReport;
  locale: string;
  isTutor: boolean;
}> = ({ round, report, locale, isTutor }) => {
  const { t } = useTranslation();
  const tutor = firstName(round.tutor_name);
  return (
    <article className="trial-fb__card trial-fb__view">
      <header className="trial-fb__view-head">
        <div>
          <p className="trial-fb__by" dir="auto">
            {t('LESSON_FEEDBACK.VIEW.BY', {
              tutor: round.tutor_name,
              date: formatSlot(report.created_at, locale),
            })}
          </p>
          <span
            className={`trial-fb__badge lesson-fb__badge lesson-fb__badge--${report.progress}`}
          >
            {t(`LESSON_FEEDBACK.PROGRESS.${report.progress.toUpperCase()}`)}
          </span>
        </div>
      </header>
      <section className="trial-fb__block">
        <h2>{t('LESSON_FEEDBACK.VIEW.COVERED')}</h2>
        <p dir="auto">{report.covered}</p>
      </section>
      <section className="trial-fb__block">
        <h2>
          {t('LESSON_FEEDBACK.VIEW.STRENGTHS', { name: round.student_name })}
        </h2>
        <p dir="auto">{report.strengths}</p>
      </section>
      <section className="trial-fb__block">
        <h2>{t('LESSON_FEEDBACK.VIEW.FOCUS')}</h2>
        <p dir="auto">{report.focus}</p>
      </section>
      {report.note_to_family && (
        <section className="trial-fb__block trial-fb__note">
          <h2>{t('LESSON_FEEDBACK.VIEW.NOTE', { tutor })}</h2>
          <p dir="auto">
            <FormatQuoteRounded aria-hidden="true" />
            {report.note_to_family}
          </p>
        </section>
      )}
      {isTutor && (
        <p className="trial-fb__locked">{t('LESSON_FEEDBACK.VIEW.LOCKED')}</p>
      )}
    </article>
  );
};

/** The family rates the lessons, or sees the rating they gave */
const RatingSection: FC<{ round: FeedbackRound; locale: string }> = ({
  round,
  locale,
}) => {
  const { t } = useTranslation();
  const location = useLocation();
  const ref = useRef<HTMLDivElement>(null);
  const tutor = firstName(round.tutor_name);
  const focus = wantsRating(location.search);

  useEffect(() => {
    if (focus && ref.current) {
      ref.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, [focus, round.can_rate]);

  if (round.review) {
    return (
      <div ref={ref}>
        <section
          className="trial-fb__card lesson-fb__rated"
          aria-labelledby="lesson-fb-rated"
        >
          <h2 id="lesson-fb-rated">{t('LESSON_FEEDBACK.RATE.DONE_TITLE')}</h2>
          <Stars value={round.review.rating} />
          <p>{t('LESSON_FEEDBACK.RATE.DONE_TEXT', { tutor })}</p>
        </section>
      </div>
    );
  }
  if (!round.can_rate) {
    // Rating closed, or a student who doesn't pay: nothing to rate here
    return focus ? (
      <div ref={ref} className="trial-fb__card trial-fb__empty">
        <p>{t('LESSON_FEEDBACK.RATE.CLOSED')}</p>
      </div>
    ) : null;
  }
  return (
    <div ref={ref}>
      <RatingFormCard round={round} locale={locale} tutor={tutor} />
    </div>
  );
};

const RatingFormCard: FC<{
  round: FeedbackRound;
  locale: string;
  tutor: string;
}> = ({ round, locale, tutor }) => {
  const { t } = useTranslation();
  const rate = useRateLessons(round.id);
  const [form, setForm] = useState<RatingForm>(emptyRating);
  const [tried, setTried] = useState(false);
  const [serverErrors, setServerErrors] = useState<string[]>([]);
  const error = ratingError(form);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setTried(true);
    setServerErrors([]);
    if (error) return;
    try {
      await rate.mutateAsync(reviewFromForm(form));
    } catch (failure) {
      const list = bookingErrorList(failure);
      setServerErrors(list.length ? list : [t('LESSON_FEEDBACK.RATE.FAILED')]);
    }
  };

  return (
    <section
      className="trial-fb__card lesson-fb__rate"
      aria-labelledby="lesson-fb-rate-title"
    >
      <form onSubmit={submit} noValidate>
        <h2 id="lesson-fb-rate-title">
          {t('LESSON_FEEDBACK.RATE.TITLE', { name: round.student_name, tutor })}
        </h2>
        <p className="lesson-fb__private">
          <LockOutlined fontSize="inherit" aria-hidden="true" />
          {t('LESSON_FEEDBACK.RATE.PRIVATE', { tutor })}
        </p>

        <div
          className="lesson-fb__stars"
          role="radiogroup"
          aria-label={t('LESSON_FEEDBACK.RATE.STARS_LABEL')}
        >
          {STARS.map((star) => (
            <button
              key={star}
              type="button"
              role="radio"
              aria-checked={form.rating === star}
              aria-label={t('LESSON_FEEDBACK.RATE.STAR', { count: star })}
              className={`lesson-fb__star${form.rating >= star ? ' is-on' : ''}`}
              onClick={() => setForm((f) => ({ ...f, rating: star }))}
            >
              {form.rating >= star ? <StarRounded /> : <StarBorderRounded />}
            </button>
          ))}
        </div>
        {tried && error === 'PICK_STARS' && (
          <p className="trial-fb__error">
            {t('LESSON_FEEDBACK.RATE.ERRORS.PICK_STARS')}
          </p>
        )}

        <p className="trial-fb__label">{t('LESSON_FEEDBACK.RATE.TAGS')}</p>
        <div className="lesson-fb__tags">
          {TAGS.map((tag) => {
            const on = form.tags.includes(tag);
            return (
              <Chip
                key={tag}
                label={t(`LESSON_FEEDBACK.TAGS.${tag.toUpperCase()}`)}
                clickable
                className={on ? 'is-on' : undefined}
                variant="outlined"
                aria-pressed={on}
                onClick={() =>
                  setForm((f) => ({ ...f, tags: toggleTag(f.tags, tag) }))
                }
              />
            );
          })}
        </div>

        <div className="trial-fb__field">
          <label className="trial-fb__label" htmlFor="lesson-fb-comment">
            {t('LESSON_FEEDBACK.RATE.COMMENT')}{' '}
            <span className="trial-fb__optional">
              {t('LESSON_FEEDBACK.FORM.OPTIONAL')}
            </span>
          </label>
          <TextField
            id="lesson-fb-comment"
            multiline
            minRows={2}
            fullWidth
            value={form.comment}
            onChange={(e) =>
              setForm((f) => ({ ...f, comment: e.target.value }))
            }
            placeholder={t('LESSON_FEEDBACK.RATE.COMMENT_HINT')}
            helperText={t('LESSON_FEEDBACK.FORM.COUNT', {
              used: form.comment.length,
              max: COMMENT_MAX,
            })}
            inputProps={{ maxLength: COMMENT_MAX, dir: 'auto' }}
          />
        </div>

        {suggestsCall(form.rating) && !form.wants_call && (
          <Alert severity="info">{t('LESSON_FEEDBACK.RATE.LOW_HINT')}</Alert>
        )}
        <FormControlLabel
          control={
            <Switch
              checked={form.wants_call}
              onChange={(e) =>
                setForm((f) => ({ ...f, wants_call: e.target.checked }))
              }
            />
          }
          label={t('LESSON_FEEDBACK.RATE.CALL')}
        />

        {serverErrors.length > 0 && (
          <Alert severity="error">
            {serverErrors.map((message) => (
              <div key={message}>{message}</div>
            ))}
          </Alert>
        )}

        <div className="trial-fb__submit">
          {round.review_closes_at && (
            <p className="trial-fb__submit-note">
              {t('LESSON_FEEDBACK.RATE.CLOSES', {
                date: formatSlot(round.review_closes_at, locale),
              })}
            </p>
          )}
          <Button
            type="submit"
            variant="contained"
            size="large"
            disabled={rate.isPending}
            startIcon={
              rate.isPending ? <CircularProgress size={18} /> : undefined
            }
          >
            {t('LESSON_FEEDBACK.RATE.SEND')}
          </Button>
        </div>
      </form>
    </section>
  );
};

/** Read-only stars */
export const Stars: FC<{ value: number }> = ({ value }) => {
  const { t } = useTranslation();
  return (
    <span
      className="lesson-fb__stars lesson-fb__stars--static"
      role="img"
      aria-label={t('LESSON_FEEDBACK.RATE.STAR', { count: value })}
    >
      {STARS.map((star) =>
        value >= star ? (
          <StarRounded key={star} className="is-on" aria-hidden="true" />
        ) : (
          <StarBorderRounded key={star} aria-hidden="true" />
        ),
      )}
    </span>
  );
};

export default LessonFeedbackPage;
