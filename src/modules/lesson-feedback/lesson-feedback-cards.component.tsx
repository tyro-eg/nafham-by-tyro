import { FC } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Button } from '@mui/material';
import {
  ArrowForwardRounded,
  StarRounded,
  TrendingUpRounded,
  WarningAmberRounded,
} from '@mui/icons-material';

import {
  useFeedbackRounds,
  useMyFamilyRating,
} from '../../hooks/useLessonFeedback';
import { subjectName } from '../dashboard/dashboard.utils';
import { firstName } from '../trial-feedback/trial-feedback.utils';
import {
  homeRounds,
  isolate,
  reportMissed,
  roundPath,
} from './lesson-feedback.utils';

import '../trial-feedback/trial-feedback.styles.scss';
import './lesson-feedback.styles.scss';

/**
 * The family's home pages: the latest progress reports, each with its
 * progress and a link to read it, and "Rate the lessons" while the family
 * can. Rounds waiting for a rating come first; ones with no report coming
 * and nothing to rate are left out. A parent sees each child's name.
 * Nothing when there is none (or while loading, or when it fails).
 */
export const ProgressReportCards: FC<{ showStudent?: boolean }> = ({
  showStudent = false,
}) => {
  const { t } = useTranslation();
  const rounds = homeRounds(useFeedbackRounds().data ?? []);
  if (rounds.length === 0) return null;

  return (
    <section className="trial-fb-cards" aria-labelledby="lesson-fb-cards-title">
      <h2 className="trial-fb-cards__title" id="lesson-fb-cards-title">
        <TrendingUpRounded aria-hidden="true" />
        {t('LESSON_FEEDBACK.CARDS.TITLE')}
      </h2>
      <ul className="trial-fb-list">
        {rounds.map((round) => {
          // Names apart from the sentence, which follows the page's direction
          const course = isolate(
            subjectName(round.course_name) || round.course_name,
          );
          const tutor = isolate(firstName(round.tutor_name));
          return (
            <li key={round.id} className="trial-fb-list__item">
              <div className="trial-fb-list__text">
                <span className="trial-fb-list__title">
                  {showStudent
                    ? t('LESSON_FEEDBACK.CARDS.ITEM_CHILD', {
                        student: isolate(round.student_name),
                        course,
                        tutor,
                      })
                    : t('LESSON_FEEDBACK.CARDS.ITEM', { course, tutor })}
                </span>
                <span className="trial-fb-list__meta" dir="auto">
                  {round.report ? (
                    <span
                      className={`trial-fb__badge lesson-fb__badge--${round.report.progress}`}
                    >
                      {t(
                        `LESSON_FEEDBACK.PROGRESS.${round.report.progress.toUpperCase()}`,
                      )}
                    </span>
                  ) : (
                    // Rating still open, but no report is coming
                    !reportMissed(round) &&
                    t('LESSON_FEEDBACK.CARDS.REPORT_COMING')
                  )}{' '}
                  {t('LESSON_FEEDBACK.PAGE.LESSONS', {
                    count: round.lessons_count,
                  })}
                </span>
              </div>
              <Button
                component={Link}
                to={roundPath(round.id, round.can_rate)}
                variant={round.can_rate ? 'contained' : 'outlined'}
                size="small"
                endIcon={<ArrowForwardRounded className="sd-flip" />}
              >
                {round.can_rate
                  ? t('LESSON_FEEDBACK.CARDS.RATE')
                  : t('LESSON_FEEDBACK.CARDS.READ')}
              </Button>
            </li>
          );
        })}
      </ul>
    </section>
  );
};

/**
 * The tutor's progress reports still to write, late ones marked, each with
 * "Write the report", above a line with their average from families. `wrap`
 * puts it in the dashboard's section; nothing shows when none are due and
 * there is no average yet.
 */
export const ProgressReportsDueList: FC<{
  wrap: (content: JSX.Element) => JSX.Element;
}> = ({ wrap }) => {
  const { t } = useTranslation();
  const due = useFeedbackRounds('due').data ?? [];
  const rating = useMyFamilyRating().data ?? null;
  if (due.length === 0 && !rating) return null;

  return wrap(
    <>
      {rating && (
        <p className="lesson-fb-rating">
          <StarRounded fontSize="small" aria-hidden="true" />
          <span>
            {t('LESSON_FEEDBACK.DUE.RATING', {
              average: rating.average.toFixed(1),
              count: rating.count,
            })}
          </span>
        </p>
      )}
      {due.length === 0 ? (
        <p className="trial-fb-list__meta">{t('LESSON_FEEDBACK.DUE.NONE')}</p>
      ) : (
        <ul className="trial-fb-list">
          {due.map((round) => {
            const late = round.report_status === 'late';
            return (
              <li
                key={round.id}
                className={`trial-fb-list__item${
                  late ? ' trial-fb-list__item--overdue' : ''
                }`}
              >
                <div className="trial-fb-list__text">
                  <span className="trial-fb-list__title" dir="auto">
                    {round.student_name} ·{' '}
                    {subjectName(round.course_name) || round.course_name}
                  </span>
                  <span className="trial-fb-list__meta">
                    {t('LESSON_FEEDBACK.PAGE.LESSONS', {
                      count: round.lessons_count,
                    })}
                  </span>
                  {late && (
                    <span className="trial-fb-list__overdue">
                      <WarningAmberRounded
                        fontSize="inherit"
                        aria-hidden="true"
                      />
                      {t('LESSON_FEEDBACK.DUE.LATE')}
                    </span>
                  )}
                </div>
                <Button
                  component={Link}
                  to={roundPath(round.id)}
                  variant={late ? 'contained' : 'outlined'}
                  size="small"
                >
                  {t('LESSON_FEEDBACK.DUE.WRITE')}
                </Button>
              </li>
            );
          })}
        </ul>
      )}
    </>,
  );
};
