import { FC } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Button, IconButton } from '@mui/material';
import { ChatBubbleOutlineRounded, VideocamRounded } from '@mui/icons-material';

import { useNextSession } from '../../../hooks/useNextSession';
import {
  useCanMessage,
  useStartConversation,
} from '../../../hooks/useStreamChat';
import { timeUntil } from '../../../lib/time-until';
import { canJoin, sessionPhase } from '../session-state';

import './next-banner.styles.scss';

const UPCOMING = { status: 'upcoming' };

/**
 * A tutor's next session in one slim line, like the "next week" reminder:
 * blue while it is ahead, green once it can be opened. It is the next one of
 * all, whatever the list is filtered by.
 */
const NextBanner: FC = () => {
  const { t, i18n } = useTranslation();
  const { session, now } = useNextSession(UPCOMING);
  const student =
    session?.session_type === 'group' ? undefined : session?.student;
  const canMessage = useCanMessage(student?.id);
  const chat = useStartConversation();
  if (!session) return null;

  const locale = `${i18n.language}-u-nu-latn`;
  const phase = sessionPhase(session, now);
  const joinable = canJoin(session, now, true);
  const start = new Date(session.start_time);
  const left = timeUntil(start, now);
  const time = (date: Date) =>
    date.toLocaleTimeString(locale, { hour: 'numeric', minute: '2-digit' });
  const name = student
    ? `${student.first_name} ${student.last_name ?? ''}`.trim()
    : t('MYSESSIONS.FILTERS.GROUPSESSION');

  const when =
    phase === 'live'
      ? t('MYSESSIONS.MAIN.CARD.LIVE_NOW')
      : left.count > 0
        ? t('MYSESSIONS.NEXT_UP.STARTS_IN', {
            time: t(`MYSESSIONS.MAIN.CARD.RELATIVE_${left.unit}`, {
              count: left.count,
            }),
          })
        : t('MYSESSIONS.MAIN.CARD.STARTING_NOW');

  return (
    <section
      className={`next-banner${phase === 'upcoming' ? '' : ' next-banner--ready'}`}
      aria-label={t('MYSESSIONS.NEXT_UP.LABEL')}
    >
      <span className="next-banner__icon" aria-hidden="true">
        <VideocamRounded />
      </span>
      <div className="next-banner__text">
        <strong>
          {t('MYSESSIONS.NEXT_UP.LABEL')} · {when}
        </strong>
        <span className="next-banner__facts">
          {student ? (
            <Link to={`/my_students/${student.id}`}>
              <bdi>{name}</bdi>
            </Link>
          ) : (
            <span>{name}</span>
          )}
          <span>
            {start.toLocaleDateString(locale, {
              weekday: 'short',
              day: 'numeric',
              month: 'short',
            })}
          </span>
          <span>
            {time(start)} – {time(new Date(session.end_time))}
          </span>
          {session.grade_subject?.full_course_name && (
            <span>
              <bdi>{session.grade_subject.full_course_name}</bdi>
            </span>
          )}
          {phase !== 'upcoming' && !joinable && (
            <span>{t('TUTOR_SESSIONS.NEXT_NO_LINK')}</span>
          )}
        </span>
      </div>
      {joinable && (
        <Button
          size="small"
          className="next-banner__join"
          onClick={() => window.open(session.session_link!, '_blank')}
        >
          {t('MYSESSIONS.MAIN.CARD.GOTO')}
        </Button>
      )}
      {canMessage && student && (
        <IconButton
          size="small"
          className="next-banner__message"
          aria-label={t('MESSAGES.MESSAGE_BUTTON')}
          title={t('MESSAGES.MESSAGE_BUTTON')}
          disabled={chat.isStarting}
          onClick={() => chat.startConversation(student.id, name)}
        >
          <ChatBubbleOutlineRounded fontSize="small" />
        </IconButton>
      )}
    </section>
  );
};

export default NextBanner;
