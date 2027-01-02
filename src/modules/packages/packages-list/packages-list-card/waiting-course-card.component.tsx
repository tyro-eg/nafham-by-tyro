import { FC } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Avatar, Button } from '@mui/material';
import { HourglassTopRounded } from '@mui/icons-material';

import type { WaitingCourse } from '../../../../hooks/useWaitingCourses';
import { onClock } from '../../../../lib/clock';
import { formatHours, subjectName } from '../../../dashboard/dashboard.utils';
import HoursRing from './hours-ring.component';

import './packages-list-card.styles.scss';

interface WaitingCourseCardProps {
  course: WaitingCourse;
  /** Whose course it is, for a parent */
  showStudent?: boolean;
}

/**
 * A course that is paid for and still waits for its tutor: a course card in
 * yellow, with nothing to book, plan or open until the tutor is chosen. Then
 * it is a package, and the usual card takes its place.
 */
const WaitingCourseCard: FC<WaitingCourseCardProps> = ({
  course,
  showStudent = false,
}) => {
  const { t, i18n } = useTranslation();
  const hours = formatHours(course.hours);
  // "IGCSE - Grade 9 - Math" says it all; a bare name says only itself
  const full = course.course_name.trim();
  const title = subjectName(full);
  const day = (date: Date, options: Intl.DateTimeFormatOptions) =>
    date.toLocaleDateString(`${i18n.language}-u-nu-latn`, options);
  const DATE = { day: 'numeric', month: 'short', year: 'numeric' } as const;

  return (
    <article
      className="pk-card pk-card--waiting"
      data-testid={`waiting-course-${course.id}`}
    >
      <header className="pk-card__head">
        <div className="pk-card__course">
          <span className="pk-card__type">
            <HourglassTopRounded />
            {t('MYPACKAGES.WAITING.STATUS')}
          </span>
          <h3 className="pk-card__title" dir="auto">
            {title}
          </h3>
          <p className="pk-card__full" dir="auto">
            {title !== full
              ? full
              : t(
                  course.package_type === 'group_course'
                    ? 'MYPACKAGES.WAITING.GROUP'
                    : 'MYPACKAGES.WAITING.PRIVATE',
                )}
          </p>
        </div>
        <div className="pk-card__left">
          <HoursRing
            value={1}
            label={t('MYPACKAGES.CARD.HOURS_SHORT', { hours })}
          />
          <span className="pk-card__left-label">
            {t('MYPACKAGES.CARD.REMAINING_HOURS')}
          </span>
        </div>
      </header>

      <div className="pk-card__person">
        <Avatar className="pk-card__avatar" aria-hidden="true">
          ?
        </Avatar>
        <div className="pk-card__who">
          <span className="pk-card__name">
            {t('MYPACKAGES.WAITING.NO_TUTOR')}
          </span>
          {showStudent && (
            <span className="pk-card__meta">
              <span className="pk-card__for">
                {t('FAMILY.FOR', { name: course.student_first_name })}
              </span>
            </span>
          )}
        </div>
      </div>

      <div className="pk-card__bar" aria-hidden="true">
        <span
          className="pk-card__seg pk-card__seg--waiting"
          style={{ width: '100%' }}
        />
      </div>
      <ul className="pk-card__legend">
        <li className="pk-card__legend-item pk-card__legend-item--used">
          <strong>0</strong> {t('MYPACKAGES.CARD.LEGEND.USED')}
        </li>
        <li className="pk-card__legend-item pk-card__legend-item--scheduled">
          <strong>0</strong> {t('MYPACKAGES.CARD.LEGEND.SCHEDULED')}
        </li>
        <li className="pk-card__legend-item pk-card__legend-item--waiting">
          <strong>{hours}</strong> {t('MYPACKAGES.WAITING.LEGEND')}
        </li>
      </ul>

      <section className="pk-card__set">
        <span className="pk-card__set-icon">
          <HourglassTopRounded aria-hidden="true" />
        </span>
        <div className="pk-card__set-text">
          <strong>{t('MYPACKAGES.WAITING.CHOOSING')}</strong>
          <span>{t('MYPACKAGES.WAITING.CHOOSING_TEXT')}</span>
        </div>
        <Button
          component={Link}
          to="/messages"
          fullWidth
          size="large"
          variant="outlined"
          className="pk-card__set-ask"
        >
          {t('MYPACKAGES.WAITING.ASK')}
        </Button>
      </section>

      <dl className="pk-card__facts">
        <div>
          <dt>{t('MYPACKAGES.CARD.BOUGHT_HOURS')}</dt>
          <dd>{t('MYPACKAGES.WAITING.BOUGHT', { hours })}</dd>
        </div>
        <div>
          <dt>{t('MYPACKAGES.WAITING.PAID')}</dt>
          <dd>{day(new Date(course.paid_at), onClock(DATE))}</dd>
        </div>
        {course.expected_start_on && (
          <div>
            <dt>{t('MYPACKAGES.WAITING.START')}</dt>
            {/* The day itself, in any time zone */}
            <dd>
              {day(new Date(`${course.expected_start_on}T00:00:00`), DATE)}
            </dd>
          </div>
        )}
      </dl>
    </article>
  );
};

export default WaitingCourseCard;
