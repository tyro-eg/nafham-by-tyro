import { FC } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  CheckCircleRounded,
  EventRounded,
  HourglassTopRounded,
} from '@mui/icons-material';

import { useWaitingCourses } from '../../../hooks/useWaitingCourses';
import { subjectName } from '../../dashboard/dashboard.utils';

import './waiting-courses.styles.scss';

interface WaitingCoursesProps {
  /** Off for a tutor */
  enabled?: boolean;
  /** Only this child's; every child's when left out */
  studentId?: number;
  /** Whose course it is, for a parent */
  showStudent?: boolean;
}

/**
 * The courses the family has paid for that still wait for their tutor. Each
 * leaves this list, and shows as a normal course, once the tutor is chosen.
 * Renders nothing when there is none.
 */
const WaitingCourses: FC<WaitingCoursesProps> = ({
  enabled = true,
  studentId,
  showStudent = false,
}) => {
  const { t, i18n } = useTranslation();
  const waiting = useWaitingCourses(enabled);
  const courses = (waiting.data ?? []).filter(
    (course) => !studentId || course.student_id === studentId,
  );
  if (courses.length === 0) return null;

  const day = (date: Date) =>
    date.toLocaleDateString(`${i18n.language}-u-nu-latn`, {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });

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
                showStudent ? course.student_first_name : null,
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
                date: day(new Date(course.paid_at)),
              })}
            </span>
            {course.expected_start_on && (
              <span className="waiting-courses__fact">
                <EventRounded fontSize="inherit" aria-hidden="true" />
                {t('MYPACKAGES.WAITING.STARTS', {
                  // The day itself, in any time zone
                  date: day(new Date(`${course.expected_start_on}T00:00:00`)),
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
