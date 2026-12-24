import { FC, Fragment } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useLocation } from 'react-router-dom';
import { Button } from '@mui/material';
import { VideocamRounded } from '@mui/icons-material';

import { useNextSession } from '../../hooks/useNextSession';
import { timeUntil } from '../../lib/time-until';
import { canJoin, sessionPhase } from '../../modules/sessions/session-state';
import { useAppSelector } from '../../redux/store';
import { selectCurrentUser } from '../../redux/user/user.selectors';
import TopNotice from '../top-notice/top-notice.component';

const UPCOMING = { status: 'upcoming' };

/**
 * A tutor's next session, with Join once it can be opened. Hidden while it
 * is ahead, it shows again once it can be.
 */
const NextSession: FC<{ userId: number }> = ({ userId }) => {
  const { t, i18n } = useTranslation();
  const { session, now } = useNextSession(UPCOMING);
  if (!session) return null;

  const locale = `${i18n.language}-u-nu-latn`;
  const phase = sessionPhase(session, now);
  const ahead = phase === 'upcoming';
  const joinable = canJoin(session, now, true);
  const start = new Date(session.start_time);
  const left = timeUntil(start, now);
  const time = (date: Date) =>
    date.toLocaleTimeString(locale, { hour: 'numeric', minute: '2-digit' });
  const student =
    session.session_type === 'group' ? undefined : session.student;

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

  const facts = [
    student ? (
      <Link to={`/my_students/${student.id}`}>
        {`${student.first_name} ${student.last_name ?? ''}`.trim()}
      </Link>
    ) : (
      t('MYSESSIONS.FILTERS.GROUPSESSION')
    ),
    start.toLocaleDateString(locale, {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
    }),
    `${time(start)} – ${time(new Date(session.end_time))}`,
    session.grade_subject?.full_course_name,
    !ahead && !joinable && t('TUTOR_SESSIONS.NEXT_NO_LINK'),
  ].filter(Boolean);

  return (
    <TopNotice
      kind="session"
      id={`${userId}:${session.id}:${ahead ? 'ahead' : 'ready'}`}
      tone="green"
      icon={<VideocamRounded />}
      label={t('MYSESSIONS.NEXT_UP.LABEL')}
      title={`${t('MYSESSIONS.NEXT_UP.LABEL')} · ${when}`}
      action={
        joinable && (
          <Button
            size="small"
            variant="contained"
            className="top-notice__action"
            onClick={() => window.open(session.session_link!, '_blank')}
          >
            {t('MYSESSIONS.MAIN.CARD.GOTO')}
          </Button>
        )
      }
    >
      {facts.map((fact, index) => (
        <Fragment key={index}>
          {index > 0 && ' · '}
          <bdi>{fact}</bdi>
        </Fragment>
      ))}
    </TopNotice>
  );
};

/** On every page of a tutor but Home, which has its own "Up next" */
const NextSessionBanner: FC = () => {
  const currentUser = useAppSelector(selectCurrentUser);
  const { pathname } = useLocation();
  if (currentUser?.type !== 'Tutor' || pathname === '/dashboard') return null;
  return <NextSession userId={currentUser.id} />;
};

export default NextSessionBanner;
