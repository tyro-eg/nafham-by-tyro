import { FC } from 'react';
import { useTranslation } from 'react-i18next';
import { Skeleton } from '@mui/material';

import { useSessions } from '../../../hooks/useSessions';
import { subjectName } from '../../dashboard/dashboard.utils';
import { sessionPhase, useNow } from '../../sessions/session-state';

interface LessonRowsProps {
  studentId: number;
  /** "upcoming", or a session status */
  status: 'upcoming' | 'completed';
  count: number;
  empty: string;
}

/** A few of the student's lessons with this tutor, nearest first */
const LessonRows: FC<LessonRowsProps> = ({
  studentId,
  status,
  count,
  empty,
}) => {
  const { t, i18n } = useTranslation();
  const now = useNow();
  const locale = `${i18n.language}-u-nu-latn`;
  const query = useSessions(1, count, { student_id: studentId, status });
  const lessons = query.data?.data ?? [];

  if (query.isLoading) return <Skeleton variant="rounded" height={64} />;
  if (query.isError) {
    return <p className="st-empty">{t('MYSESSIONS.ERROR_TITLE')}</p>;
  }
  if (lessons.length === 0) return <p className="st-empty">{empty}</p>;

  return (
    <ul className="st-rows">
      {lessons.map((lesson) => {
        const start = new Date(lesson.start_time);
        const phase = sessionPhase(lesson, now);
        return (
          <li key={lesson.id} className="st-row">
            <span className="st-row__date" aria-hidden="true">
              <strong>
                {start.toLocaleDateString(locale, { day: 'numeric' })}
              </strong>
              {start.toLocaleDateString(locale, { month: 'short' })}
            </span>
            <span className="st-row__text">
              <strong dir="auto">
                {subjectName(lesson.grade_subject?.full_course_name)}
              </strong>
              <span>
                {start.toLocaleString(locale, {
                  weekday: 'long',
                  hour: 'numeric',
                  minute: '2-digit',
                })}
              </span>
            </span>
            {phase === 'live' && (
              <span className="st-chip st-chip--mint">
                {t('MYSESSIONS.MAIN.CARD.LIVE_NOW')}
              </span>
            )}
            {phase === 'paused' && (
              <span className="st-chip">{t('MY_STUDENTS.PAGE.PAUSED')}</span>
            )}
          </li>
        );
      })}
    </ul>
  );
};

export default LessonRows;
