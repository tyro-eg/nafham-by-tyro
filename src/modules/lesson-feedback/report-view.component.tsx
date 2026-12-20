import { FC } from 'react';
import { useTranslation } from 'react-i18next';
import { FormatQuoteRounded, HourglassTopRounded } from '@mui/icons-material';

import type {
  FeedbackRound,
  ProgressReport,
  RoundFacts,
} from '../../hooks/useLessonFeedback';
import { formatSlot } from '../trial/trial.types';
import { firstName } from '../trial-feedback/trial-feedback.utils';
import { reportMissed } from './lesson-feedback.utils';

const shortDate = (iso: string, locale: string) =>
  new Date(iso).toLocaleDateString(locale, { day: 'numeric', month: 'short' });

/** What the records say: the lessons held, the ones that weren't, homework */
export const FactsCard: FC<{ facts: RoundFacts; locale: string }> = ({
  facts,
  locale,
}) => {
  const { t } = useTranslation();
  const notHeld = facts.cancelled + facts.missed;
  return (
    <div className="trial-fb__card lesson-fb__facts">
      <div className="lesson-fb__fact">
        <strong>{facts.lessons_held}</strong>
        <span>
          {t('LESSON_FEEDBACK.FACTS.HELD', { count: facts.lessons_held })}
        </span>
        <small>
          {facts.lesson_dates
            .map((date) => shortDate(date, locale))
            .join(' · ')}
        </small>
      </div>
      <div className="lesson-fb__fact">
        <strong>{notHeld}</strong>
        <span>{t('LESSON_FEEDBACK.FACTS.NOT_HELD')}</span>
        {notHeld > 0 && (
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

/** The family's view, and the tutor's once it can no longer be changed */
export const ReportView: FC<{
  round: FeedbackRound;
  report: ProgressReport;
  locale: string;
  isTutor: boolean;
}> = ({ round, report, locale, isTutor }) => {
  const { t } = useTranslation();
  return (
    <article className="trial-fb__card trial-fb__view">
      <header className="trial-fb__view-head">
        <div>
          <p className="trial-fb__by">
            {t('LESSON_FEEDBACK.VIEW.BY', {
              tutor: round.tutor_name,
              date: formatSlot(report.created_at, locale),
            })}
          </p>
          <span
            className={`trial-fb__badge lesson-fb__badge--${report.progress}`}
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
          <h2>
            {t('LESSON_FEEDBACK.VIEW.NOTE', {
              tutor: firstName(round.tutor_name),
            })}
          </h2>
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

/** No report: the tutor can no longer write it; the family waits for it, or
 * is told none is coming */
export const NoReport: FC<{ round: FeedbackRound; isTutor: boolean }> = ({
  round,
  isTutor,
}) => {
  const { t } = useTranslation();
  const tutor = firstName(round.tutor_name);
  return (
    <div className="trial-fb__card trial-fb__empty">
      <HourglassTopRounded
        className="trial-fb__empty-icon"
        aria-hidden="true"
      />
      <p>
        {isTutor
          ? t('LESSON_FEEDBACK.WAITING.TUTOR_CLOSED')
          : reportMissed(round)
            ? t('LESSON_FEEDBACK.WAITING.FAMILY_CLOSED', { tutor })
            : t('LESSON_FEEDBACK.WAITING.FAMILY', { tutor })}
      </p>
    </div>
  );
};
