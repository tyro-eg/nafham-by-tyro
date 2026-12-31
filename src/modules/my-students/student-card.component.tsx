import { FC } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Avatar, Button, IconButton, Tooltip } from '@mui/material';
import {
  CalendarMonthRounded,
  ChatBubbleOutlineRounded,
  FamilyRestroomRounded,
} from '@mui/icons-material';

import { useStartConversation } from '../../hooks/useStreamChat';
import { formatHours } from '../dashboard/dashboard.utils';
import { returnDay } from '../sessions/session-state';
import {
  initialsOf,
  studentName,
  StudentSummary,
  toneOf,
} from './my-students.utils';
import type { StudentWorkKind } from './student-work.component';

/** Courses a card names before "+2" */
const COURSES_SHOWN = 2;

interface StudentCardProps {
  student: StudentSummary;
  /** The parent is the group's heading, so the card needn't repeat it */
  hideParent?: boolean;
  onWork: (student: StudentSummary, kind: StudentWorkKind) => void;
}

/**
 * One student at a glance: who, whose child, what they learn, the hours
 * left and the next lesson. The card opens the student's page; its buttons
 * upload a material, set homework or open the chat.
 */
const StudentCard: FC<StudentCardProps> = ({
  student,
  hideParent = false,
  onWork,
}) => {
  const { t, i18n } = useTranslation();
  const chat = useStartConversation();
  const locale = `${i18n.language}-u-nu-latn`;
  const name = studentName(student);
  const { hoursRemaining, hoursPurchased, courses } = student;
  const share =
    hoursPurchased > 0
      ? Math.min(100, (hoursRemaining / hoursPurchased) * 100)
      : 0;
  const more = courses.length - COURSES_SHOWN;
  const paused = courses.filter((c) => c.backOn);

  return (
    <li className="ms-card">
      <div className="ms-card__top">
        <Avatar
          src={student.avatar}
          alt=""
          className={`ms-card__avatar ms-card__avatar--${toneOf(student.id)}`}
        >
          {initialsOf(student)}
        </Avatar>
        <div className="ms-card__who">
          <h3 className="ms-card__name" dir="auto">
            {/* The link covers the card; the buttons sit above it */}
            <Link to={`/my_students/${student.id}`} className="ms-card__link">
              {name}
            </Link>
          </h3>
          {!hideParent && student.parentName && (
            <span className="ms-card__parent">
              <FamilyRestroomRounded titleAccess={t('PEOPLE_FILTER.PARENT')} />
              <span
                dir="auto"
                title={t('MY_STUDENTS.CARD.PARENT', {
                  name: student.parentName,
                })}
              >
                {student.parentName}
              </span>
            </span>
          )}
        </div>
        <span
          className={`ms-card__status ms-card__status--${
            student.active ? 'active' : 'inactive'
          }`}
        >
          {student.active
            ? t('MY_STUDENTS.STATUS.ACTIVE')
            : t('MY_STUDENTS.STATUS.INACTIVE')}
        </span>
      </div>

      <ul className="ms-card__courses">
        {courses.slice(0, COURSES_SHOWN).map((course) => (
          <li key={course.key} className="ms-card__course" dir="auto">
            <strong>{course.subject}</strong>
            {course.level && ` · ${course.level}`}
          </li>
        ))}
        {more > 0 && (
          <li className="ms-card__course ms-card__course--more">
            {t('MY_STUDENTS.CARD.MORE_COURSES', { count: more })}
          </li>
        )}
        {paused.length > 0 && (
          <li className="ms-card__course ms-card__course--paused">
            {t('MYSESSIONS.MAIN.CARD.PAUSED_BACK', {
              date: returnDay(paused[0].backOn!, i18n.language),
            })}
          </li>
        )}
      </ul>

      <div className="ms-card__hours">
        {hoursPurchased > 0 ? (
          <>
            <div className="ms-card__hours-row">
              <span>{t('MY_STUDENTS.CARD.HOURS_LEFT')}</span>
              <strong>
                {t('MY_STUDENTS.CARD.HOURS_OF', {
                  left: formatHours(hoursRemaining),
                  total: formatHours(hoursPurchased),
                })}
              </strong>
            </div>
            <span
              className="ms-card__track"
              role="progressbar"
              aria-label={t('MY_STUDENTS.CARD.HOURS_LEFT')}
              aria-valuemin={0}
              aria-valuemax={hoursPurchased}
              aria-valuenow={hoursRemaining}
            >
              <span className="ms-card__bar" style={{ width: `${share}%` }} />
            </span>
          </>
        ) : (
          <span className="ms-muted">{t('MY_STUDENTS.CARD.NO_PACKAGE')}</span>
        )}
      </div>

      <p className="ms-card__next">
        <CalendarMonthRounded aria-hidden="true" />
        <span className="ms-muted">{t('MY_STUDENTS.CARD.NEXT')}</span>
        <strong>
          {student.nextSessionAt
            ? new Date(student.nextSessionAt).toLocaleString(locale, {
                weekday: 'short',
                day: 'numeric',
                month: 'short',
                hour: 'numeric',
                minute: '2-digit',
              })
            : t('MY_STUDENTS.CARD.NONE')}
        </strong>
      </p>

      <div className="ms-card__actions">
        {/* All need a course with this student; a trial alone has none */}
        {hoursPurchased > 0 && (
          <>
            <Button
              size="small"
              variant="outlined"
              onClick={() => onWork(student, 'material')}
            >
              {t('MY_STUDENTS.CARD.UPLOAD')}
            </Button>
            <Button
              size="small"
              variant="outlined"
              onClick={() => onWork(student, 'homework')}
            >
              {t('MY_STUDENTS.CARD.HOMEWORK')}
            </Button>
          </>
        )}
        {chat.isAvailable && hoursPurchased > 0 && (
          <Tooltip title={t('MESSAGES.MESSAGE_BUTTON')}>
            <span>
              <IconButton
                size="small"
                className="ms-card__chat"
                aria-label={t('MY_STUDENTS.CARD.MESSAGE_NAMED', { name })}
                disabled={chat.isStarting}
                onClick={() =>
                  chat.startConversation(student.id, courses[0]?.subject)
                }
              >
                <ChatBubbleOutlineRounded fontSize="small" />
              </IconButton>
            </span>
          </Tooltip>
        )}
      </div>
    </li>
  );
};

export default StudentCard;
