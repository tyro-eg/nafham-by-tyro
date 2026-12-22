import { FC, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Button, Skeleton } from '@mui/material';
import {
  CheckCircleRounded,
  EditRounded,
  TrendingUpRounded,
} from '@mui/icons-material';

import { useRtlClass } from '../../assets/utils/utils';
import { useAppSelector } from '../../redux/store';
import { selectCurrentUser } from '../../redux/user/user.selectors';
import {
  useFeedbackRound,
  type FeedbackRound,
} from '../../hooks/useLessonFeedback';
import { subjectName } from '../dashboard/dashboard.utils';
import { savedKind } from './lesson-feedback.utils';
import ReportFormCard from './report-form.component';
import { FactsCard, NoReport, ReportView } from './report-view.component';
import { RatingSection } from './rating.component';

import '../sessions/dashboard-shell.styles.scss';
import '../trial-feedback/trial-feedback.styles.scss';
import './lesson-feedback.styles.scss';

/**
 * /progress-reports/:id, where the emails and chat notices lead. After every
 * 4 lessons the tutor writes a progress report here (and can correct it for
 * 2 days); the family reads it and whoever pays rates the lessons. The
 * rating goes to Nafham, never to the tutor. ?rate=1 brings it into view.
 */
const LessonFeedbackPage: FC = () => {
  const { t, i18n } = useTranslation();
  const rtlClass = useRtlClass();
  const locale = `${i18n.language}-u-nu-latn`;
  const param = Number(useParams().id);
  const id = Number.isInteger(param) && param > 0 ? param : 0;
  const query = useFeedbackRound(id);
  const user = useAppSelector(selectCurrentUser);
  const isTutor = user?.type === 'Tutor';
  /** Just sent: the first time, or a correction (no new email then) */
  const [saved, setSaved] = useState<'sent' | 'changed' | null>(null);

  const round = query.data;
  const status = (query.error as { response?: { status?: number } } | null)
    ?.response?.status;
  // A failed refetch keeps the round on screen; only a page without one
  // says it couldn't be found or loaded. A bad address is never asked for.
  const notFound = !id || (!round && status === 404);
  const failed = !round && query.isError && !notFound;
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
            {round && <RoundFacts round={round} />}
          </div>
        </div>
      </header>

      <div className="container dashboard-page__body">
        {query.isLoading && <Skeleton variant="rounded" height={320} />}

        {(notFound || failed) && (
          <div className="trial-fb__card trial-fb__empty">
            <p>
              {notFound
                ? t('LESSON_FEEDBACK.PAGE.NOT_FOUND')
                : t('LESSON_FEEDBACK.PAGE.ERROR')}
            </p>
            {notFound ? (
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
          // Starts again from the sent report when it changes (sent from
          // another tab), not on every refetch of the round
          <ReportFormCard
            key={round.report?.updated_at ?? 'new'}
            round={round}
            locale={locale}
            onSaved={(after) => setSaved(savedKind(round.report, after.report))}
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
          <NoReport round={round} isTutor={isTutor} />
        )}

        {/* The server decides who rates (can_rate) and sends a rating only to
            whoever gave it, so a child reading the report sees neither */}
        {round && !isTutor && <RatingSection round={round} locale={locale} />}
      </div>
    </section>
  );
};

/** Under the title: the course, the tutor and how many lessons. Each name
 * keeps its own direction; the line follows the page's */
const RoundFacts: FC<{ round: FeedbackRound }> = ({ round }) => {
  const { t } = useTranslation();
  return (
    <p className="dashboard-header__subtitle trial-fb__facts">
      <span dir="auto">
        {subjectName(round.course_name) || round.course_name}
      </span>
      <span aria-hidden="true">·</span>
      <span dir="auto">{round.tutor_name}</span>
      <span aria-hidden="true">·</span>
      <span>
        {t('LESSON_FEEDBACK.PAGE.LESSONS', { count: round.lessons_count })}
      </span>
    </p>
  );
};

export default LessonFeedbackPage;
