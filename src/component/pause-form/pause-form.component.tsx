import { FC } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Alert,
  Checkbox,
  CircularProgress,
  FormControlLabel,
  TextField,
} from '@mui/material';

import { FREEZE_REASONS } from '../../hooks/useFreezes';
import { weeklyPatternLabel } from '../../hooks/useScheduleChanges';
import { changeErrorMessage } from '../../hooks/useSessionChanges';
import { formatDay } from '../../lib/format-instant';
import { addDays, formatSlot } from '../../modules/trial/trial.types';
import { quickWeeks } from './pause-days';
import type { PauseFormState } from './usePauseForm';

import './pause-form.styles.scss';

const NOTE_LENGTH = 500;

/** The first and last day, what they cancel and keep, why, a note */
const PauseForm: FC<{ form: PauseFormState }> = ({ form }) => {
  const { t, i18n } = useTranslation();
  const locale = `${i18n.language}-u-nu-latn`;
  const {
    limits,
    preview,
    earliest,
    minDays,
    maxDays,
    holdMaxDays,
    startsOn,
    endsOn,
    days,
    lengthOk,
    tooSoon,
    datesOk,
    releases,
    reason,
    note,
    releaseOk,
    error,
  } = form;
  const minutes = (count: number) =>
    t('MYSESSIONS.MAIN.CARD.MINUTES_COUNT', { count });

  if (limits.isError) {
    return (
      <Alert severity="error">
        {changeErrorMessage(limits.error, t('SESSION_CHANGES.FREEZE.ERROR'))}
      </Alert>
    );
  }
  if (!limits.data) {
    return (
      <div className="pause-form__loading">
        <CircularProgress size={24} />
      </div>
    );
  }

  return (
    <div className="pause-form">
      <div className="pause-form__dates">
        <TextField
          size="small"
          type="date"
          label={t('SESSION_CHANGES.FREEZE.FROM')}
          value={startsOn}
          onChange={(event) => form.pickStart(event.target.value)}
          inputProps={{ min: earliest }}
          InputLabelProps={{ shrink: true }}
        />
        <TextField
          size="small"
          type="date"
          label={t('SESSION_CHANGES.FREEZE.TO')}
          value={endsOn}
          onChange={(event) => form.pickEnd(event.target.value)}
          inputProps={{
            min: startsOn ? addDays(startsOn, minDays - 1) : undefined,
            max: startsOn ? addDays(startsOn, maxDays - 1) : undefined,
          }}
          InputLabelProps={{ shrink: true }}
        />
      </div>
      {quickWeeks(minDays, maxDays).length > 0 && (
        <div className="pause-form__quick">
          {quickWeeks(minDays, maxDays).map((weeks) => (
            <button
              key={weeks}
              type="button"
              aria-pressed={days === weeks * 7}
              className={`pause-form__chip${days === weeks * 7 ? ' is-selected' : ''}`}
              onClick={() => form.pickLength(weeks * 7)}
            >
              {t('SESSION_CHANGES.CHAT.PROMPT.WEEKS', { count: weeks })}
            </button>
          ))}
        </div>
      )}
      {startsOn && endsOn && (
        <p className={`pause-form__length${datesOk ? '' : ' is-wrong'}`}>
          {tooSoon
            ? t('SESSION_CHANGES.FREEZE.TOO_SOON', {
                day: formatDay(earliest, locale),
              })
            : !lengthOk
              ? t('SESSION_CHANGES.FREEZE.LENGTH_WRONG', {
                  min: minDays,
                  max: maxDays,
                })
              : // Over 14 days nothing is booked again, so nothing resumes
                t(
                  releases
                    ? 'SESSION_CHANGES.FREEZE.LENGTH_UNTIL'
                    : 'SESSION_CHANGES.FREEZE.LENGTH',
                  {
                    count: days,
                    last: formatDay(endsOn, locale),
                    resume: formatDay(addDays(endsOn, 1), locale),
                  },
                )}
        </p>
      )}

      {datesOk && (
        <div className="pause-form__preview">
          {preview.isFetching && <CircularProgress size={16} />}
          {preview.data && (
            <>
              <p className="pause-form__preview-title">
                {t('SESSION_CHANGES.FREEZE.CANCELS', {
                  count: preview.data.lessons.length,
                })}
              </p>
              {preview.data.lessons.length > 0 && (
                <ul className="pause-form__lessons">
                  {preview.data.lessons.map((lesson) => (
                    <li key={lesson.id}>
                      {formatSlot(lesson.start_time, locale)}
                    </li>
                  ))}
                </ul>
              )}
              {releases ? (
                <Alert severity="warning" className="pause-form__release">
                  <p className="pause-form__release-text">
                    {preview.data.weekly_pattern.length > 0
                      ? t('SESSION_CHANGES.FREEZE.RELEASE_WARNING', {
                          hold: holdMaxDays,
                          times: weeklyPatternLabel(
                            preview.data.weekly_pattern,
                            locale,
                            minutes,
                          ),
                        })
                      : t('SESSION_CHANGES.FREEZE.RELEASE_WARNING_NO_TIMES', {
                          hold: holdMaxDays,
                        })}
                  </p>
                  <FormControlLabel
                    control={
                      <Checkbox
                        size="small"
                        checked={releaseOk}
                        onChange={(event) =>
                          form.setReleaseOk(event.target.checked)
                        }
                      />
                    }
                    label={t('SESSION_CHANGES.FREEZE.RELEASE_CONFIRM')}
                  />
                </Alert>
              ) : preview.data.weekly_pattern.length > 0 ? (
                <p className="pause-form__kept">
                  {t('SESSION_CHANGES.FREEZE.KEPT', {
                    times: weeklyPatternLabel(
                      preview.data.weekly_pattern,
                      locale,
                      minutes,
                    ),
                  })}
                </p>
              ) : (
                <p className="pause-form__kept">
                  {t('SESSION_CHANGES.FREEZE.NO_PATTERN')}
                </p>
              )}
            </>
          )}
        </div>
      )}

      <p className="pause-form__label">{t('SESSION_CHANGES.FREEZE.WHY')}</p>
      <div className="pause-form__chips" role="radiogroup">
        {FREEZE_REASONS.map((key) => (
          <button
            key={key}
            type="button"
            role="radio"
            aria-checked={reason === key}
            className={`pause-form__chip${reason === key ? ' is-selected' : ''}`}
            onClick={() => form.setReason(key)}
          >
            {t(`SESSION_CHANGES.FREEZE.REASONS.${key.toUpperCase()}`)}
          </button>
        ))}
      </div>

      <TextField
        size="small"
        fullWidth
        multiline
        minRows={2}
        label={t('SESSION_CHANGES.FREEZE.NOTE')}
        value={note}
        onChange={(event) =>
          form.setNote(event.target.value.slice(0, NOTE_LENGTH))
        }
        inputProps={{ maxLength: NOTE_LENGTH, dir: 'auto' }}
      />

      {error && (
        <Alert severity="error" className="pause-form__error">
          {error}
        </Alert>
      )}
    </div>
  );
};

export default PauseForm;
