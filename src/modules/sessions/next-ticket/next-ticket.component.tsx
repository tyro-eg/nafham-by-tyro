import { FC } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Avatar, Button, IconButton } from '@mui/material';
import {
  ChatBubbleOutlineRounded,
  RocketLaunchRounded,
  VideocamRounded,
} from '@mui/icons-material';
import { parseISO } from 'date-fns';

import { useNextSession } from '../../../hooks/useNextSession';
import {
  useCanMessage,
  useStartConversation,
} from '../../../hooks/useStreamChat';
import {
  canJoin,
  minutesSinceStart,
  sessionPhase,
  TUTOR_EARLY_MINUTES,
} from '../session-state';
import { countdown } from './countdown';

import './next-ticket.styles.scss';

const UPCOMING = { status: 'upcoming' };
const PARTS = ['days', 'hours', 'minutes'] as const;

/**
 * A tutor's next session as a ticket: who, what and when on it, and a stub
 * that counts down and opens the room. Whatever the list is filtered by.
 */
const NextTicket: FC<{ parentNames?: Map<number, string> }> = ({
  parentNames,
}) => {
  const { t, i18n } = useTranslation();
  const { session, now } = useNextSession(UPCOMING);
  const student =
    session?.session_type === 'group' ? undefined : session?.student;
  const canMessage = useCanMessage(student?.id);
  const chat = useStartConversation();
  if (!session) return null;

  const locale = `${i18n.language}-u-nu-latn`;
  const phase = sessionPhase(session, now);
  const start = parseISO(session.start_time);
  const time = (date: Date) =>
    date.toLocaleTimeString(locale, { hour: 'numeric', minute: '2-digit' });
  const left = countdown(start, now);
  const since = minutesSinceStart(session, now);
  const joinable = canJoin(session, now, true);

  const name = student
    ? `${student.first_name} ${student.last_name ?? ''}`.trim()
    : t('MYSESSIONS.FILTERS.GROUPSESSION');
  const parent = student && parentNames?.get(student.id);
  const course = (session.grade_subject?.full_course_name ?? '')
    .split(' - ')
    .map((part) => part.trim())
    .filter(Boolean);

  return (
    <section
      className={`ticket ticket--${phase}`}
      aria-label={t('TUTOR_SESSIONS.NEXT.LABEL')}
    >
      <div className="ticket__main">
        <p className="ticket__eyebrow">
          <RocketLaunchRounded aria-hidden="true" />
          {t(`TUTOR_SESSIONS.NEXT.${phase === 'live' ? 'NOW' : 'LABEL'}`)}
          {session.session_type === 'trial' && (
            <span className="ticket__chip">
              {t('MYSESSIONS.FILTERS.FREETRIALSESSION')}
            </span>
          )}
        </p>

        <div className="ticket__who">
          <Avatar
            src={student?.image || undefined}
            alt=""
            className="ticket__avatar"
          >
            {student?.first_name?.[0]}
            {student?.last_name?.[0]}
          </Avatar>
          <div>
            <h2 className="ticket__name">
              {student ? (
                <Link to={`/my_students/${student.id}`}>
                  <bdi>{name}</bdi>
                </Link>
              ) : (
                name
              )}
            </h2>
            {parent && (
              <p className="ticket__parent">
                {t('MY_STUDENTS.CARD.PARENT', { name: parent })}
              </p>
            )}
          </div>
          {canMessage && student && (
            <IconButton
              className="ticket__message"
              aria-label={t('MESSAGES.MESSAGE_BUTTON')}
              title={t('MESSAGES.MESSAGE_BUTTON')}
              disabled={chat.isStarting}
              onClick={() => chat.startConversation(student.id, name)}
            >
              <ChatBubbleOutlineRounded />
            </IconButton>
          )}
        </div>

        <dl className="ticket__facts">
          <div>
            <dt>{t('TUTOR_SESSIONS.NEXT.DATE')}</dt>
            <dd>
              {start.toLocaleDateString(locale, {
                weekday: 'short',
                day: 'numeric',
                month: 'short',
              })}
            </dd>
          </div>
          <div>
            <dt>{t('TUTOR_SESSIONS.NEXT.TIME')}</dt>
            <dd>
              {time(start)} – {time(parseISO(session.end_time))}
            </dd>
          </div>
          {course.length > 0 && (
            <div>
              <dt>{t('TUTOR_SESSIONS.NEXT.COURSE')}</dt>
              <dd>
                <bdi>{course[course.length - 1]}</bdi>
                {course.length > 1 && (
                  <small>
                    <bdi>{course.slice(0, -1).join(' · ')}</bdi>
                  </small>
                )}
              </dd>
            </div>
          )}
        </dl>
      </div>

      <div className="ticket__stub">
        {phase === 'live' ? (
          <>
            <p className="ticket__live">
              <span aria-hidden="true" />
              {t('MYSESSIONS.MAIN.CARD.LIVE_NOW')}
            </p>
            {since > 0 && (
              <p className="ticket__hint">
                {t('MYSESSIONS.MAIN.CARD.STARTED_AGO', { count: since })}
              </p>
            )}
          </>
        ) : (
          <>
            <p className="ticket__label">{t('TUTOR_SESSIONS.NEXT.IN')}</p>
            <div className="ticket__clock" role="timer">
              {PARTS.map((part) => (
                <span key={part}>
                  <strong>{String(left[part]).padStart(2, '0')}</strong>
                  <small>
                    {t(`TUTOR_SESSIONS.NEXT.${part.toUpperCase()}`)}
                  </small>
                </span>
              ))}
            </div>
          </>
        )}
        <Button
          className="ticket__join"
          startIcon={<VideocamRounded />}
          disabled={!joinable}
          onClick={() => window.open(session.session_link!, '_blank')}
        >
          {t('MYSESSIONS.MAIN.CARD.GOTO')}
        </Button>
        {!joinable && (
          <p className="ticket__hint">
            {phase === 'upcoming'
              ? t('TUTOR_SESSIONS.NEXT.OPENS', { count: TUTOR_EARLY_MINUTES })
              : t('TUTOR_SESSIONS.NEXT.NO_LINK')}
          </p>
        )}
      </div>
    </section>
  );
};

export default NextTicket;
