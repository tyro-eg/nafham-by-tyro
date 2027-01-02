import { FC } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  CheckCircleRounded,
  EventRounded,
  HourglassTopRounded,
} from '@mui/icons-material';

import { useWaitingCourses } from '../../../hooks/useWaitingCourses';
import { onClock } from '../../../lib/clock';
import { subjectName } from '../../dashboard/dashboard.utils';

import './waiting-courses.styles.scss';

/**
 * The courses the family has paid for that still wait for their tutor, every
 * child's. Each leaves this list, and shows as a normal course, once the tutor is chosen.
 * Renders nothing when there is none.
 */
const WaitingCourses: FC = () => {
  const { t, i18n } = useTranslation();
  const courses = useWaitingCourses().data ?? [];
  if (courses.length === 0) return null;

  const day = (date: Date, options: Intl.DateTimeFormatOptions) =>
    date.toLocaleDateString(`${i18n.language}-u-nu-latn`, options);
  const DATE = { day: 'numeric', month: 'short', year: 'numeric' } as const;

  return (
    <section className="waiting-courses" aria-labelledby="waiting-courses">
      <h2 className="waiting-courses__title" id="waiting-courses">
        <HourglassTopRounded fontSize="inherit" aria-hidden="true" />
        {t('MYPACKAGES.WAITING.TITLE')}
      </h2>
      <p className="waiting-courses__text">{t('MYPACKAGES.WAITING.TEXT')}</p>
      <ul className="waiting-courses__list">
        {courses.map((course) => (
          <li key={course.id} className="waiting-courses__card">
            <span className="waiting-courses__status">
              {t('MYPACKAGES.WAITING.STATUS')}
            </span>
            <span className="waiting-courses__course" dir="auto">
              {subjectName(course.course_name)}
            </span>
            <span className="waiting-courses__meta" dir="auto">
              {[
                course.student_first_name,
                t('MYPACKAGES.WAITING.HOURS', { hours: course.hours }),
                t(
                  course.package_type === 'group_course'
                    ? 'MYPACKAGES.WAITING.GROUP'
                    : 'MYPACKAGES.WAITING.PRIVATE',
                ),
              ]
                .filter(Boolean)
                .join(' · ')}
            </span>
            <span className="waiting-courses__fact waiting-courses__fact--paid">
              <CheckCircleRounded fontSize="inherit" aria-hidden="true" />
              {t('MYPACKAGES.WAITING.PAID_ON', {
                date: day(new Date(course.paid_at), onClock(DATE)),
              })}
            </span>
            {course.expected_start_on && (
              <span className="waiting-courses__fact">
                <EventRounded fontSize="inherit" aria-hidden="true" />
                {t('MYPACKAGES.WAITING.STARTS', {
                  // The day itself, in any time zone
                  date: day(
                    new Date(`${course.expected_start_on}T00:00:00`),
                    DATE,
                  ),
                })}
              </span>
            )}
          </li>
        ))}
      </ul>
      <Link to="/messages" className="waiting-courses__link">
        {t('MYPACKAGES.WAITING.ASK')}
      </Link>
    </section>
  );
};

export default WaitingCourses;
