import { FC } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Button } from '@mui/material';
import {
  ArrowForwardRounded,
  RateReviewRounded,
  WarningAmberRounded,
} from '@mui/icons-material';

import {
  useTrialFeedbackDue,
  useTrialFeedbacks,
} from '../../hooks/useTrialFeedback';
import { subjectName } from '../dashboard/dashboard.utils';
import { formatSlot } from '../trial/trial.types';
import { feedbackPath, firstName } from './trial-feedback.utils';

import './trial-feedback.styles.scss';

/** How many of the latest feedbacks the home pages show */
const LATEST = 3;

/**
 * The family's home pages: the tutors' latest feedback after free trials,
 * one row each with the level and a link to read it. A parent sees each
 * child's name. Nothing when there is none.
 */
export const TrialFeedbackCards: FC<{ showStudent?: boolean }> = ({
  showStudent = false,
}) => {
  const { t, i18n } = useTranslation();
  const locale = `${i18n.language}-u-nu-latn`;
  const feedbacks = (useTrialFeedbacks().data ?? []).slice(0, LATEST);
  if (feedbacks.length === 0) return null;

  return (
    <section className="trial-fb-cards" aria-labelledby="trial-fb-cards-title">
      <h2 className="trial-fb-cards__title" id="trial-fb-cards-title">
        <RateReviewRounded aria-hidden="true" />
        {t('TRIAL_FEEDBACK.CARDS.TITLE')}
      </h2>
      <ul className="trial-fb-list">
        {feedbacks.map((feedback) => {
          const course =
            subjectName(feedback.course_name) || feedback.course_name;
          return (
            <li key={feedback.id} className="trial-fb-list__item">
              <div className="trial-fb-list__text">
                <span className="trial-fb-list__title" dir="auto">
                  {showStudent
                    ? t('TRIAL_FEEDBACK.CARDS.ITEM_CHILD', {
                        student: feedback.student_name,
                        course,
                        tutor: firstName(feedback.tutor_name),
                      })
                    : t('TRIAL_FEEDBACK.CARDS.ITEM', {
                        course,
                        tutor: firstName(feedback.tutor_name),
                      })}
                </span>
                <span className="trial-fb-list__meta" dir="auto">
                  <span
                    className={`trial-fb__badge trial-fb__badge--${feedback.level}`}
                  >
                    {t(`TRIAL_FEEDBACK.LEVELS.${feedback.level.toUpperCase()}`)}
                  </span>{' '}
                  {t('TRIAL_FEEDBACK.PAGE.TRIAL_ON', {
                    date: formatSlot(feedback.trial_at, locale),
                  })}
                </span>
              </div>
              <Button
                component={Link}
                to={feedbackPath(feedback.session_id)}
                variant="outlined"
                size="small"
                endIcon={<ArrowForwardRounded className="sd-flip" />}
              >
                {t('TRIAL_FEEDBACK.CARDS.READ')}
              </Button>
            </li>
          );
        })}
      </ul>
    </section>
  );
};

/**
 * The tutor's free trials still waiting for feedback, overdue ones marked,
 * each with "Write feedback". `wrap` puts the list in (the dashboard's
 * section); nothing shows when none are due.
 */
export const TrialFeedbackDueList: FC<{
  wrap: (list: JSX.Element) => JSX.Element;
}> = ({ wrap }) => {
  const { t, i18n } = useTranslation();
  const locale = `${i18n.language}-u-nu-latn`;
  const due = useTrialFeedbackDue().data ?? [];
  if (due.length === 0) return null;

  return wrap(
    <ul className="trial-fb-list">
      {due.map((trial) => (
        <li
          key={trial.session_id}
          className={`trial-fb-list__item${
            trial.overdue ? ' trial-fb-list__item--overdue' : ''
          }`}
        >
          <div className="trial-fb-list__text">
            <span className="trial-fb-list__title" dir="auto">
              {trial.student_name} ·{' '}
              {subjectName(trial.course_name) || trial.course_name}
            </span>
            <span className="trial-fb-list__meta">
              {t('TRIAL_FEEDBACK.PAGE.TRIAL_ON', {
                date: formatSlot(trial.trial_at, locale),
              })}
            </span>
            {trial.overdue && (
              <span className="trial-fb-list__overdue">
                <WarningAmberRounded fontSize="inherit" aria-hidden="true" />
                {t('TRIAL_FEEDBACK.DUE.OVERDUE')}
              </span>
            )}
          </div>
          <Button
            component={Link}
            to={feedbackPath(trial.session_id)}
            variant={trial.overdue ? 'contained' : 'outlined'}
            size="small"
          >
            {t('TRIAL_FEEDBACK.DUE.WRITE')}
          </Button>
        </li>
      ))}
    </ul>,
  );
};
