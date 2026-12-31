import React, { useState, useEffect } from 'react';
import { Avatar, Button, Dialog } from '@mui/material';
import {
  TimerTwoTone,
  CheckCircle,
  Cancel,
  PauseCircleOutlined,
  ChatBubbleOutlineRounded,
  Group,
  Person,
  Schedule,
  CalendarToday,
  Timer,
  AutoAwesomeRounded,
  EventRepeatRounded,
  EventBusyRounded,
  AssignmentRounded,
  RateReviewRounded,
} from '@mui/icons-material';
import { feedbackPath } from '../../../../trial-feedback/trial-feedback.utils';
import CancelSessionModal from '../../../../../modals/cancel-session-modal/cancel-session-modal.component';
import RescheduleSessionModal from '../../../../../modals/reschedule-session-modal/reschedule-session-modal.component';
import AssignHomeworkModal from '../../../../../modals/assign-homework-modal/assign-homework-modal.component';
import { formatSlot } from '../../../../trial/trial.types';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate } from 'react-router-dom';
import { differenceInMinutes, parseISO, format } from 'date-fns';
import { arSA } from 'date-fns/locale/ar-SA';
import { enUS } from 'date-fns/locale/en-US';
import RatingSummary from '../../../../../component/rating-summary/rating-summary.component';
import { selectCurrentUser } from '../../../../../redux/user/user.selectors';
import { useRtlClass } from '../../../../../assets/utils/utils';
import {
  useCanMessage,
  useStartConversation,
} from '../../../../../hooks/useStreamChat';

import { useAppSelector } from '../../../../../redux/store';
import { useFamily } from '../../../../../hooks/useFamily';
import { childColor } from '../../../../../lib/family-child';
import { ASSISTANT_COMING_SOON } from '../../../../../lib/features';
import { timeUntil } from '../../../../../lib/time-until';
import { SessionType } from '../../../../../assets/types';
import {
  canJoin,
  minutesSinceStart,
  missedLabel,
  returnDay,
  sessionPhase,
  useNow,
} from '../../../session-state';

import RequestSessionsModal from '../../../../../modals/request-sessions-modal/request-sessions-modal.component';
import {
  ReportLinkProblem,
  TutorMeetingLink,
} from './meeting-link-panel.component';

import './sessions-list-card.styles.scss';

interface SessionListCardProps {
  session: SessionType;
  /** Whose child the student is, on the tutor's own list */
  parentName?: string;
}

// Soft background and ink pairs for initials, picked by name so a person
// keeps the same colour everywhere
// (tints of the brand sky blue, navy and yellow)
const AVATAR_TONES = [
  ['#d6f1fc', '#1d7fa3'],
  ['#e6ebf1', '#2c3e50'],
  ['#fff3cc', '#8a6400'],
  ['#eef9fe', '#2fa3c9'],
  ['#dfe5ec', '#161c2d'],
  ['#ecfdf3', '#2f8f2e'],
];

const PersonAvatar: React.FC<{
  person?: { first_name?: string; last_name?: string; image?: string | null };
  alt: string;
}> = ({ person, alt }) => {
  if (person?.image) {
    return <img src={person.image} alt={alt} loading="lazy" />;
  }
  const name = `${person?.first_name ?? ''}${person?.last_name ?? ''}`;
  const hash = [...name].reduce((sum, ch) => sum + ch.charCodeAt(0), 0);
  const [bg, ink] = AVATAR_TONES[hash % AVATAR_TONES.length];
  return (
    <span
      className="sessions-card__initials"
      style={{ background: bg, color: ink }}
      aria-label={alt}
      role="img"
    >
      {person?.first_name?.[0]}
      {person?.last_name?.[0]}
    </span>
  );
};

const SessionListCard: React.FC<SessionListCardProps> = ({
  session,
  parentName,
}) => {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const currentUser = useAppSelector(selectCurrentUser);
  const isParentViewer = currentUser?.type === 'Parent';
  const family = useFamily(isParentViewer);
  const childIndex = (family.data?.children ?? []).findIndex(
    (child) => child.id === session.student?.id,
  );
  const childTone = childColor(childIndex < 0 ? 0 : childIndex);
  const rtlClass = useRtlClass();

  const [isInstructor, setIsInstructor] = useState(false);
  const [sessionName, setSessionName] = useState('');
  // The other person in the session; chat only when the backend allows it
  const counterpart = isInstructor ? session.student : session.tutor;
  const allowed = useCanMessage(counterpart?.id);
  // A free trial has no chat: it opens when the family pays
  const canMessage = allowed && session.can_message !== false;
  const chat = useStartConversation();
  const [sessionDuration, setSessionDuration] = useState(0);
  // Cancelling and moving: the backend says what this viewer may do; for
  // anything else the family asks the back office (19 Nov 2026)
  const [changeModal, setChangeModal] = useState<'cancel' | 'move' | null>(
    null,
  );
  const [changeOpen, setChangeOpen] = useState(false);
  const [settingHomework, setSettingHomework] = useState(false);
  const proposal = session.pending_reschedule_request;

  const locales = { ar: arSA, en: enUS };

  useEffect(() => {
    setIsInstructor(session?.tutor?.id === currentUser?.id);
    calculateSessionDetails();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session, currentUser]);

  useEffect(() => {
    calculateSessionDetails();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [i18n.language]);

  const calculateSessionDetails = () => {
    setSessionDuration(
      differenceInMinutes(
        parseISO(session.end_time!),
        parseISO(session.start_time!),
      ),
    );
    setSessionName(
      session.session_type === 'trial'
        ? t('MYSESSIONS.FILTERS.FREETRIALSESSION')
        : session.session_type === 'group'
          ? t('MYSESSIONS.FILTERS.GROUPSESSION')
          : t('MYSESSIONS.FILTERS.1TO1SESSION'),
    );
  };

  const getRelativeSessionDate = () => {
    if (!session.start_time) return '';
    const left = timeUntil(parseISO(session.start_time), now);
    return t(`MYSESSIONS.MAIN.CARD.RELATIVE_${left.unit}`, {
      count: left.count,
    });
  };

  const goToSession = () => {
    if (session.session_link) {
      window.open(session.session_link, '_blank');
    }
  };

  const isInstructorAndNotGroup = () =>
    isInstructor && session.session_type !== 'group';

  const notInstructorOrIsGroup = () =>
    !isInstructor || session.session_type === 'group';

  const locale = locales[i18n.language as 'en' | 'ar'];
  const intlLocale = `${i18n.language}-u-nu-latn`;
  const startDate = parseISO(session.start_time!);
  // Ticks every 30 s so countdowns and the Join button move on their own
  const now = useNow();
  const phase = sessionPhase(session, now);
  const isLive = phase === 'live';
  const isUpcoming =
    isLive || phase === 'upcoming' || phase === 'starting_soon';
  const joinable = canJoin(session, now, isInstructor);
  const courseParts = (session.grade_subject?.full_course_name ?? '')
    .split(' - ')
    .map((part) => part.trim())
    .filter(Boolean);
  // The tutor sets homework from a one-to-one session that is on or done
  const canSetHomework =
    isInstructor &&
    session.session_type !== 'group' &&
    !!session.student?.id &&
    !!session.grade_subject?.id &&
    (session.status === 'completed' || isLive || phase === 'awaiting');
  const typeVariant =
    session.session_type === 'group'
      ? 'group'
      : session.session_type === 'trial'
        ? 'trial'
        : 'private';

  return (
    <article
      className={`sessions-card sessions-card--${isUpcoming ? 'upcoming' : 'past'} sessions-card--phase-${phase}${isLive ? ' sessions-card--live' : ''}`}
    >
      <div className="sessions-card__date">
        <span className="sessions-card__date-month">
          {format(startDate, 'MMM', { locale })}
        </span>
        <span className="sessions-card__date-day">
          {format(startDate, 'd', { locale })}
        </span>
        <span className="sessions-card__date-weekday">
          {format(startDate, 'EEE', { locale })}
        </span>
      </div>

      <div className="sessions-card__main">
        <div className="sessions-card__badges">
          {phase === 'upcoming' && (
            <span className="sessions-card__status sessions-card__status--upcoming">
              <Timer aria-hidden="true" />
              {t('MYSESSIONS.MAIN.CARD.WILLGOLIVE')} {getRelativeSessionDate()}
            </span>
          )}

          {phase === 'starting_soon' && (
            <span className="sessions-card__status sessions-card__status--soon">
              <Timer aria-hidden="true" />
              {differenceInMinutes(startDate, now) > 0
                ? `${t('MYSESSIONS.MAIN.CARD.STARTING_SOON')} ${getRelativeSessionDate()}`
                : t('MYSESSIONS.MAIN.CARD.STARTING_NOW')}
            </span>
          )}

          {isLive && (
            <span className="sessions-card__status sessions-card__status--live">
              <span className="sessions-card__pulse" aria-hidden="true" />
              {t('MYSESSIONS.MAIN.CARD.LIVE_NOW')}
              {minutesSinceStart(session, now) > 0 &&
                ` · ${t('MYSESSIONS.MAIN.CARD.STARTED_AGO', {
                  count: minutesSinceStart(session, now),
                })}`}
            </span>
          )}

          {phase === 'awaiting' && (
            <span className="sessions-card__status sessions-card__status--awaiting">
              <Timer aria-hidden="true" />
              {t('MYSESSIONS.MAIN.CARD.AWAITING')}
            </span>
          )}

          {session.status === 'completed' && (
            <span className="sessions-card__status sessions-card__status--completed">
              <CheckCircle aria-hidden="true" />
              {t('MYSESSIONS.MAIN.CARD.COMPLETED')}
            </span>
          )}

          {phase === 'missed' && (
            <span className="sessions-card__status sessions-card__status--missed">
              <Cancel aria-hidden="true" />
              {missedLabel(session, currentUser?.id, t)}
            </span>
          )}

          {session.paused && phase === 'paused' && (
            <span className="sessions-card__status sessions-card__status--paused">
              <PauseCircleOutlined aria-hidden="true" />
              {t('MYSESSIONS.MAIN.CARD.PAUSED_BACK', {
                date: returnDay(session.paused.returns_on, i18n.language),
              })}
            </span>
          )}

          {phase === 'cancelled' && (
            <span className="sessions-card__status sessions-card__status--canceled">
              <Cancel aria-hidden="true" />
              {t('MYSESSIONS.MAIN.CARD.CANCELLED')}
            </span>
          )}

          <span
            className={`sessions-card__badge sessions-card__badge--${typeVariant}`}
          >
            {session.session_type === 'group' ? <Group /> : <Person />}
            {sessionName}
          </span>
        </div>

        {phase === 'awaiting' && (
          <p className="sessions-card__hint">
            {t(
              session.meeting_provider === 'zoom'
                ? 'MYSESSIONS.MAIN.CARD.AWAITING_HINT_ZOOM'
                : 'MYSESSIONS.MAIN.CARD.AWAITING_HINT',
            )}
          </p>
        )}
        {phase === 'starting_soon' && !isInstructor && (
          <p className="sessions-card__hint">
            {t('MYSESSIONS.MAIN.CARD.JOIN_HINT')}
          </p>
        )}
        {phase === 'missed' && !session.missed_by && (
          <p className="sessions-card__hint">
            {t('MYSESSIONS.MAIN.CARD.MISSED_UNKNOWN')}
          </p>
        )}
        {phase === 'cancelled' && session.cancelled_by && (
          <p className="sessions-card__hint">
            {session.cancellation_reason === 'tutor_no_show'
              ? t('SESSION_CHANGES.CANCELLED_BY.TUTOR_NO_SHOW')
              : t(
                  `SESSION_CHANGES.CANCELLED_BY.${session.cancelled_by.toUpperCase()}`,
                )}
            {session.cancellation_reason &&
              session.cancelled_by !== 'admin' &&
              session.cancellation_reason !== 'tutor_no_show' &&
              ` · ${t(
                `SESSION_CHANGES.REASONS.${session.cancellation_reason.toUpperCase()}`,
                {
                  defaultValue: session.cancellation_reason,
                },
              )}`}
          </p>
        )}
        {proposal && isUpcoming && (
          <div className="sessions-card__proposal">
            <EventRepeatRounded aria-hidden="true" />
            <div>
              <p className="sessions-card__proposal-title">
                {proposal.mine
                  ? t('SESSION_CHANGES.PROPOSAL.YOURS', {
                      count: proposal.options.length,
                    })
                  : t('SESSION_CHANGES.PROPOSAL.THEIRS', {
                      name: proposal.proposed_by_first_name,
                      count: proposal.options.length,
                    })}
              </p>
              <p className="sessions-card__proposal-times">
                {proposal.options
                  .map((option) => formatSlot(option.start_time, intlLocale))
                  .join(' · ')}
              </p>
              <Link to="/requests" className="sessions-card__proposal-link">
                {proposal.mine
                  ? t('SESSION_CHANGES.PROPOSAL.OPEN_SENT')
                  : t('SESSION_CHANGES.PROPOSAL.ANSWER')}
              </Link>
            </div>
          </div>
        )}

        {/* The tutor's own meeting link; the student says it isn't working */}
        {isInstructor ? (
          <TutorMeetingLink session={session} />
        ) : (
          <ReportLinkProblem session={session} />
        )}

        <p className="sessions-card__time">
          <span className="sessions-card__time-item">
            <Schedule aria-hidden="true" />
            {format(startDate, 'p', { locale })}
          </span>
          <span className="sessions-card__time-item sessions-card__time-item--muted">
            <TimerTwoTone aria-hidden="true" />
            {t('MYSESSIONS.MAIN.CARD.MINUTES_COUNT', {
              count: sessionDuration,
            })}
          </span>
          <span className="sessions-card__time-item sessions-card__time-item--muted">
            <CalendarToday aria-hidden="true" />
            {format(startDate, 'PP', { locale })}
          </span>
        </p>

        {session?.grade_subject?.full_course_name && (
          <p className="sessions-card__subject">
            {courseParts.length > 1 ? (
              <>
                <span className="sessions-card__subject-name">
                  {courseParts[courseParts.length - 1]}
                </span>
                <span className="sessions-card__subject-meta">
                  {courseParts.slice(0, -1).join(' · ')}
                </span>
              </>
            ) : (
              session.grade_subject.full_course_name
            )}
          </p>
        )}

        {isParentViewer ? (
          <div className="sessions-card__parties">
            <div className="sessions-card__party sessions-card__party--tutor">
              <Avatar
                src={session.tutor?.image || undefined}
                alt=""
                className="sessions-card__party-avatar"
              >
                {session.tutor?.first_name?.[0]}
              </Avatar>
              <div className="sessions-card__party-text">
                <span className="sessions-card__party-label">
                  {t('HOMEWORK.CARD.TUTOR')}
                </span>
                <span className="sessions-card__party-name">
                  {session.tutor?.first_name} {session.tutor?.last_name ?? ''}
                </span>
              </div>
            </div>
            <div
              className="sessions-card__party sessions-card__party--student"
              style={{ '--kid': childTone } as React.CSSProperties}
            >
              <Avatar alt="" className="sessions-card__party-avatar">
                {session.student?.first_name?.[0]}
              </Avatar>
              <div className="sessions-card__party-text">
                <span className="sessions-card__party-label">
                  {t('HOMEWORK.CARD.STUDENT')}
                </span>
                <span className="sessions-card__party-name">
                  {session.student?.first_name}{' '}
                  {session.student?.last_name ?? ''}
                </span>
              </div>
            </div>
          </div>
        ) : (
          <div className="sessions-card__person">
            {isInstructorAndNotGroup() && (
              <div className="sessions-card__avatar">
                <PersonAvatar person={session.student} alt="student" />
              </div>
            )}
            {notInstructorOrIsGroup() && (
              <Button
                className="sessions-card__avatar sessions-card__instructor-img"
                onClick={() => navigate(`/profile/${session.tutor?.id}`)}
              >
                <PersonAvatar person={session.tutor} alt="Tutor" />
              </Button>
            )}
            <div className="sessions-card__person-info">
              {isInstructorAndNotGroup() && (
                <>
                  <p className="sessions-card__name" dir="auto">
                    {session.student?.first_name && (
                      <Link to={`/my_students/${session.student.id}`}>
                        {`${session.student.first_name} ${session.student.last_name ?? ''}`}
                      </Link>
                    )}
                  </p>
                  {parentName && (
                    <p className="sessions-card__parent" dir="auto">
                      {t('MY_STUDENTS.CARD.PARENT', { name: parentName })}
                    </p>
                  )}
                </>
              )}
              {notInstructorOrIsGroup() && (
                <p className="sessions-card__name">
                  {session.tutor?.first_name
                    ? `${session.tutor?.first_name} ${session.tutor?.last_name ?? ''}`
                    : ''}
                </p>
              )}
              {/* The tutor's rating only makes sense when the counterpart is the tutor */}
              {!isInstructor &&
                session.session_type !== 'group' &&
                !!session.tutor?.rating && (
                  <RatingSummary
                    className="sessions-card__rating"
                    value={session.tutor.rating}
                  />
                )}
            </div>
          </div>
        )}
      </div>

      <div className={`sessions-card__actions ${rtlClass}`}>
        {/* A free trial's feedback: the tutor writes it, the family reads it */}
        {session.session_type === 'trial' &&
          isInstructor &&
          session.trial_feedback_status === 'due' && (
            <Button
              className="sessions-card__actions-button"
              component={Link}
              to={feedbackPath(session.id)}
              variant="contained"
              color="primary"
              startIcon={<RateReviewRounded />}
            >
              {t('TRIAL_FEEDBACK.SESSION.WRITE')}
            </Button>
          )}
        {session.session_type === 'trial' &&
          session.trial_feedback_status === 'written' && (
            <Button
              className="sessions-card__actions-button"
              component={Link}
              to={feedbackPath(session.id)}
              variant="outlined"
              color="secondary"
              startIcon={<RateReviewRounded />}
            >
              {isInstructor
                ? t('TRIAL_FEEDBACK.SESSION.READ_OWN')
                : t('TRIAL_FEEDBACK.SESSION.READ')}
            </Button>
          )}
        {/* The AI Teaching Assistant: the plan before, the note after */}
        {isInstructor &&
          !ASSISTANT_COMING_SOON &&
          (session.plan_status ||
            session.note_status ||
            session.recording_status) && (
            <Button
              className="sessions-card__actions-button"
              component={Link}
              to={`/assistant?student=${session.student.id}&course=${session.grade_subject.id}&tab=${
                session.plan_status && !session.note_status
                  ? 'plan'
                  : 'insights'
              }`}
              variant="outlined"
              color="secondary"
              startIcon={<AutoAwesomeRounded />}
            >
              {session.note_status
                ? t('ASSISTANT.SESSION.NOTE_READY')
                : session.plan_status
                  ? t('ASSISTANT.SESSION.PLAN_READY')
                  : t('ASSISTANT.SESSION.RECORDING')}
            </Button>
          )}
        {canSetHomework && (
          <Button
            className="sessions-card__actions-button"
            variant="outlined"
            color="secondary"
            startIcon={<AssignmentRounded />}
            onClick={() => setSettingHomework(true)}
          >
            {t('HOMEWORK.SET_FROM_SESSION')}
          </Button>
        )}
        {settingHomework && (
          <Dialog
            maxWidth="sm"
            fullWidth
            open
            onClose={() => setSettingHomework(false)}
            aria-labelledby="assign-homework-title"
          >
            <AssignHomeworkModal
              fromSession={{
                studentId: session.student.id,
                courseId: session.grade_subject.id,
                sessionId: session.id,
              }}
              handleClose={() => setSettingHomework(false)}
            />
          </Dialog>
        )}
        {/* The back office for what the family can't do here themselves
            (catchup: only the pair's next session can be cancelled or moved
            from the website; for the others, ask) */}
        {!isInstructor &&
          session.session_type !== 'group' &&
          session.status === 'scheduled' &&
          phase === 'upcoming' &&
          !session.can_cancel &&
          !session.can_propose_move && (
            <Button
              className="sessions-card__actions-button"
              variant="text"
              color="secondary"
              startIcon={<EventRepeatRounded />}
              onClick={() => setChangeOpen(true)}
            >
              {t('SESSION_REQUEST.CHANGE.BUTTON')}
            </Button>
          )}
        {changeOpen && (
          <Dialog
            maxWidth="sm"
            fullWidth
            open
            onClose={() => setChangeOpen(false)}
          >
            <RequestSessionsModal
              changeSession={{
                id: session.id,
                label: `${sessionName} · ${format(
                  parseISO(session.start_time),
                  'EEE d MMM, h:mm a',
                  { locale },
                )}`,
              }}
              handleClose={() => setChangeOpen(false)}
            />
          </Dialog>
        )}
        {canMessage && counterpart?.id && (
          <Button
            className="sessions-card__actions-button"
            variant="outlined"
            color="secondary"
            startIcon={<ChatBubbleOutlineRounded />}
            disabled={chat.isStarting}
            onClick={() => chat.startConversation(counterpart.id, sessionName)}
          >
            {t('MESSAGES.MESSAGE_BUTTON')}
          </Button>
        )}
        {/* Moving by proposal and cancelling: what the backend allows this viewer */}
        {session.can_propose_move && !proposal && (
          <Button
            className="sessions-card__actions-button sessions-card__actions-button--move"
            variant="outlined"
            color="secondary"
            startIcon={<EventRepeatRounded />}
            onClick={() => setChangeModal('move')}
          >
            {t('SESSION_CHANGES.MOVE.BUTTON')}
          </Button>
        )}
        {session.can_cancel && (
          <Button
            className="sessions-card__actions-button sessions-card__actions-button--cancel"
            variant="text"
            color="inherit"
            startIcon={<EventBusyRounded />}
            onClick={() => setChangeModal('cancel')}
          >
            {t('MYSESSIONS.MAIN.CARD.CANCEL')}
          </Button>
        )}
        <Dialog
          open={changeModal === 'cancel'}
          onClose={() => setChangeModal(null)}
          maxWidth="sm"
          fullWidth
        >
          <CancelSessionModal
            session={session}
            isInstructor={isInstructor}
            handleClose={() => setChangeModal(null)}
          />
        </Dialog>
        <Dialog
          open={changeModal === 'move'}
          onClose={() => setChangeModal(null)}
          maxWidth="sm"
          fullWidth
        >
          <RescheduleSessionModal
            session={session}
            handleClose={() => setChangeModal(null)}
          />
        </Dialog>
        {(isLive || phase === 'starting_soon') && (
          <div className="sessions-card__status-wrapper">
            {/* {isInstructor && (
              <Button
                className="sessions-card__status-wrapper-button endSession"
                color="secondary"
                variant="contained"
                onClick={() => openCancelModal('end')}
              >
                {t('MYSESSIONS.MAIN.CARD.END')}
              </Button>
            )} */}
            <Button
              className="sessions-card__status-wrapper-button"
              color="primary"
              variant="contained"
              onClick={goToSession}
              disabled={!joinable}
            >
              {t('MYSESSIONS.MAIN.CARD.GOTO')}
            </Button>
          </div>
        )}
      </div>
    </article>
  );
};

export default SessionListCard;
