import { FC, FormEvent, useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  Alert,
  Button,
  Chip,
  CircularProgress,
  FormControlLabel,
  Switch,
} from '@mui/material';
import {
  LockOutlined,
  StarBorderRounded,
  StarRounded,
} from '@mui/icons-material';

import {
  useRateLessons,
  type FeedbackRound,
} from '../../hooks/useLessonFeedback';
import { formatSlot } from '../trial/trial.types';
import { firstName } from '../trial-feedback/trial-feedback.utils';
import {
  COMMENT_MAX,
  STARS,
  TAGS,
  emptyRating,
  ratingCard,
  ratingError,
  reviewFromForm,
  suggestsCall,
  toggleTag,
  wantsRating,
  type RatingForm,
} from './lesson-feedback.utils';
import {
  CountedText,
  ServerErrors,
  useSendOnce,
} from './feedback-fields.component';

/**
 * The payer rates the lessons, or sees the rating they gave. ?rate=1 brings
 * it into view. When the time runs out (or it is rated elsewhere) while the
 * form is open, the server refuses and the round read again says so here.
 */
export const RatingSection: FC<{ round: FeedbackRound; locale: string }> = ({
  round,
  locale,
}) => {
  const { t } = useTranslation();
  const ref = useRef<HTMLDivElement>(null);
  const cameToRate = wantsRating(useLocation().search);
  const [hadForm] = useState(round.can_rate);
  const card = ratingCard(round, cameToRate || hadForm);
  const tutor = firstName(round.tutor_name);

  useEffect(() => {
    if (cameToRate && card) {
      ref.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, [cameToRate, card]);

  if (!card) return null;
  return (
    <div ref={ref} className="lesson-fb__rating">
      {card === 'form' && (
        <RatingFormCard round={round} locale={locale} tutor={tutor} />
      )}
      {card === 'rated' && round.review && (
        <section
          className="trial-fb__card lesson-fb__rated"
          aria-labelledby="lesson-fb-rated"
        >
          <h2 id="lesson-fb-rated">{t('LESSON_FEEDBACK.RATE.DONE_TITLE')}</h2>
          <Stars value={round.review.rating} />
          <p>{t('LESSON_FEEDBACK.RATE.DONE_TEXT', { tutor })}</p>
        </section>
      )}
      {card === 'closed' && (
        <div className="trial-fb__card trial-fb__empty">
          <p>{t('LESSON_FEEDBACK.RATE.CLOSED')}</p>
        </div>
      )}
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
  const { send, errors: serverErrors } = useSendOnce(
    t('LESSON_FEEDBACK.RATE.FAILED'),
  );
  const [form, setForm] = useState<RatingForm>(emptyRating);
  const [tried, setTried] = useState(false);
  const error = tried ? ratingError(form) : null;
  const set = <K extends keyof RatingForm>(key: K, value: RatingForm[K]) =>
    setForm((current) => ({ ...current, [key]: value }));

  const submit = (event: FormEvent) => {
    event.preventDefault();
    setTried(true);
    if (ratingError(form)) return;
    // Once rated the round comes back with the rating, and this form goes
    void send(async () => {
      await rate.mutateAsync(reviewFromForm(form));
    });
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

        {/* Real radios: Tab reaches the group, the arrow keys move along it
            (the browser follows the page's direction), Space picks */}
        <div
          className="lesson-fb__stars"
          role="radiogroup"
          aria-label={t('LESSON_FEEDBACK.RATE.STARS_LABEL')}
          aria-describedby={
            error === 'PICK_STARS' ? 'lesson-fb-stars-error' : undefined
          }
        >
          {STARS.map((star) => (
            <label
              key={star}
              className={`lesson-fb__star${form.rating >= star ? ' is-on' : ''}`}
            >
              <input
                type="radio"
                name="rating"
                value={star}
                checked={form.rating === star}
                onChange={() => set('rating', star)}
                aria-label={t('LESSON_FEEDBACK.RATE.STAR', { count: star })}
              />
              {form.rating >= star ? (
                <StarRounded aria-hidden="true" />
              ) : (
                <StarBorderRounded aria-hidden="true" />
              )}
            </label>
          ))}
        </div>
        {error === 'PICK_STARS' && (
          <p className="trial-fb__error" id="lesson-fb-stars-error">
            {t('LESSON_FEEDBACK.RATE.ERRORS.PICK_STARS')}
          </p>
        )}

        <p className="trial-fb__label" id="lesson-fb-tags-label">
          {t('LESSON_FEEDBACK.RATE.TAGS')}
        </p>
        <div
          className="lesson-fb__tags"
          role="group"
          aria-labelledby="lesson-fb-tags-label"
        >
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
                onClick={() => set('tags', toggleTag(form.tags, tag))}
              />
            );
          })}
        </div>

        <CountedText
          id="lesson-fb-comment"
          label={t('LESSON_FEEDBACK.RATE.COMMENT')}
          optional
          value={form.comment}
          onChange={(value) => set('comment', value)}
          placeholder={t('LESSON_FEEDBACK.RATE.COMMENT_HINT')}
          max={COMMENT_MAX}
          rows={2}
          error={
            error === 'TOO_LONG'
              ? t('LESSON_FEEDBACK.FORM.ERRORS.TOO_LONG')
              : undefined
          }
        />

        {suggestsCall(form.rating) && !form.wants_call && (
          <Alert severity="info">{t('LESSON_FEEDBACK.RATE.LOW_HINT')}</Alert>
        )}
        <FormControlLabel
          control={
            <Switch
              checked={form.wants_call}
              onChange={(e) => set('wants_call', e.target.checked)}
            />
          }
          label={t('LESSON_FEEDBACK.RATE.CALL')}
        />

        <ServerErrors errors={serverErrors} />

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
const Stars: FC<{ value: number }> = ({ value }) => {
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
