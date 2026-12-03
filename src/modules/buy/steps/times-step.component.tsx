import { FC, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, Button, CircularProgress } from '@mui/material';
import {
  ArrowBackRounded,
  ArrowForwardRounded,
  EditCalendarRounded,
} from '@mui/icons-material';

import type { PurchaseTutor } from '../../../hooks/usePurchases';
import { localTimeZone } from '../../../lib/weekly-schedule';
import {
  canPick,
  groupOpeningsByDay,
  isPicked,
  togglePick,
  type TutorOpening,
} from '../pick-times';

interface TimesStepProps {
  /** Who teaches: only a chosen tutor's times are picked here */
  choiceKind?: 'tutor' | 'match' | 'renewal';
  loading: boolean;
  /** The chosen tutor, with their openings in the payer's range */
  tutor?: PurchaseTutor;
  /** How many weekly times to pick: the lessons a week */
  required: number;
  picked: TutorOpening[];
  onChange: (picked: TutorOpening[]) => void;
  onChangeRange: () => void;
  onBack: () => void;
  onNext: () => void;
}

/**
 * The chosen tutor's open weekly times inside the payer's range, grouped by
 * day in the payer's time zone. The payer picks one per lesson a week, none
 * running into another; they are sent to the tutor once the payment is
 * through and kept for the child until the tutor answers.
 */
const TimesStep: FC<TimesStepProps> = ({
  choiceKind,
  loading,
  tutor,
  required,
  picked,
  onChange,
  onChangeRange,
  onBack,
  onNext,
}) => {
  const { t, i18n } = useTranslation();
  const locale = `${i18n.language}-u-nu-latn`;
  const openings = useMemo(() => tutor?.openings ?? [], [tutor]);
  const days = useMemo(() => groupOpeningsByDay(openings), [openings]);

  const back = (
    <Button
      className="trial__back"
      variant="outlined"
      startIcon={<ArrowBackRounded />}
      onClick={onBack}
    >
      {t('BUY.ACTIONS.BACK')}
    </Button>
  );

  const next = (
    <Button
      className="trial__cta"
      variant="contained"
      endIcon={<ArrowForwardRounded />}
      onClick={onNext}
    >
      {t('BUY.ACTIONS.NEXT')}
    </Button>
  );

  // Nafham matching a tutor, or more hours with the same one: no times here
  if (choiceKind === 'match' || choiceKind === 'renewal') {
    return (
      <div className="trial__step">
        <Alert severity="info">
          {choiceKind === 'match'
            ? t('BUY.TIMES.BY_NAFHAM_TEXT')
            : t('BUY.TIMES.RENEWAL_TEXT')}
        </Alert>
        <div className="trial__actions">
          {back}
          {next}
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="trial__loading">
        <CircularProgress size={28} />
      </div>
    );
  }

  if (!tutor) {
    return (
      <div className="trial__step">
        <Alert severity="info">{t('BUY.TIMES.TUTOR_GONE')}</Alert>
        <div className="trial__actions">{back}</div>
      </div>
    );
  }

  // No openings to pick from (no range was given): the tutor's times are
  // arranged by our team after payment, as before
  const nothingToPick = openings.length === 0;
  const tooFew = !nothingToPick && openings.length < required;
  const done = nothingToPick || picked.length === required;
  const dayName = (iso: string) =>
    new Date(iso).toLocaleDateString(locale, { weekday: 'long' });
  const timeOf = (iso: string) =>
    new Date(iso).toLocaleTimeString(locale, {
      hour: 'numeric',
      minute: '2-digit',
    });

  return (
    <div className="trial__step">
      <div>
        <h2 className="trial__step-title">
          {t('BUY.TIMES.TITLE', { name: tutor.first_name })}
        </h2>
        <p className="trial__hint">
          {t('BUY.TIMES.TEXT', { count: required, name: tutor.first_name })}
        </p>
      </div>

      {nothingToPick && (
        <Alert severity="info">
          {t('BUY.TIMES.NONE', { name: tutor.first_name })}
        </Alert>
      )}

      {tooFew && (
        <Alert
          severity="warning"
          action={
            <Button
              size="small"
              startIcon={<EditCalendarRounded />}
              onClick={onChangeRange}
            >
              {t('BUY.TIMES.CHANGE_RANGE')}
            </Button>
          }
        >
          {t('BUY.TIMES.TOO_FEW', {
            name: tutor.first_name,
            count: openings.length,
          })}
        </Alert>
      )}

      {days.length > 0 && (
        <>
          <p className="trial-choice__label buy-times__count">
            {t('BUY.TIMES.PICKED', { count: picked.length, max: required })}
          </p>
          <div className="buy-times">
            {days.map((day) => (
              <div key={day.weekday} className="trial-choice buy-times__day">
                <p className="trial-choice__label">
                  {dayName(day.openings[0].next_start)}
                </p>
                <div className="trial__times">
                  {day.openings.map((opening) => {
                    const selected = isPicked(picked, opening);
                    const blocked = !canPick(picked, opening, required);
                    return (
                      <button
                        key={`${opening.wday}-${opening.minute_of_day}`}
                        type="button"
                        className={`trial-choice__item ${selected ? 'is-selected' : ''}`}
                        aria-pressed={selected}
                        disabled={blocked}
                        title={blocked ? t('BUY.TIMES.BLOCKED') : undefined}
                        onClick={() =>
                          onChange(togglePick(picked, opening, required))
                        }
                      >
                        <span className="trial-choice__name">
                          {timeOf(opening.next_start)}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
          <p className="trial__hint">
            {t('BUY.WHEN.TIMEZONE', { tz: localTimeZone() })}{' '}
            {t('BUY.TIMES.AFTER_PAY', { name: tutor.first_name })}
          </p>
        </>
      )}

      <div className="trial__actions">
        {back}
        <Button
          className="trial__cta"
          variant="contained"
          endIcon={<ArrowForwardRounded />}
          disabled={!done}
          onClick={onNext}
        >
          {t('BUY.ACTIONS.NEXT')}
        </Button>
      </div>
    </div>
  );
};

export default TimesStep;
