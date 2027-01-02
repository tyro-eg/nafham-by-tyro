import { FC, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Alert, Button } from '@mui/material';
import {
  BlockRounded,
  EventAvailableRounded,
  HourglassTopRounded,
  SearchOffRounded,
  ScheduleSendRounded,
} from '@mui/icons-material';

import {
  useCancelTrialRequest,
  isOpenTrial,
  useTrialRequests,
  type FamilyTrial,
} from '../../hooks/useTrial';
import { bookingErrorMessage } from '../../hooks/useSessions';
import { useAppSelector } from '../../redux/store';
import { selectCurrentUser } from '../../redux/user/user.selectors';
import SuggestedTimes from './suggested-times.component';
import { formatSlot, pickAgainDraft, saveDraft } from './trial.types';

import { withClock } from '../../lib/clock-names';
import './trial-requests-card.styles.scss';

interface TrialRequestsCardProps {
  /** A parent's every child at once, with each child's name */
  allChildren?: boolean;
  /** Show the child's name on each request */
  showStudent?: boolean;
  className?: string;
  /** Requests the page already shows elsewhere */
  hide?: FamilyTrial['id'][];
}

/**
 * The family's free-trial requests still waiting for an instructor, or
 * that nobody could take: status, who was asked, when they hear back at
 * the latest, Cancel, and for an unmatched one "Pick another time". Shows
 * nothing when there are none.
 */
const TrialRequestsCard: FC<TrialRequestsCardProps> = ({
  allChildren = false,
  showStudent = false,
  className,
  hide = [],
}) => {
  const { t } = useTranslation();
  const requests = useTrialRequests({ allChildren });
  const open = (requests.data ?? []).filter(
    (request) => isOpenTrial(request) && !hide.includes(request.id),
  );

  if (!open.length) return null;

  return (
    <section
      className={`trial-reqs ${className ?? ''}`}
      aria-label={t('TRIAL.REQUESTS.TITLE')}
    >
      <header className="trial-reqs__head">
        <h2 className="trial-reqs__title">{t('TRIAL.REQUESTS.TITLE')}</h2>
      </header>
      <ul className="trial-reqs__list">
        {open.map((request) => (
          <TrialRequestRow
            key={request.id}
            request={request}
            showStudent={showStudent}
          />
        ))}
      </ul>
    </section>
  );
};

/**
 * One trial request, whatever its status: waiting (for our team or an
 * instructor), unmatched, booked, refused by our team, or cancelled. Also
 * listed on the Requests page (Free trials).
 */
export const TrialRequestRow: FC<{
  request: FamilyTrial;
  showStudent?: boolean;
}> = ({ request, showStudent = false }) => {
  const { t, i18n } = useTranslation();
  const locale = `${i18n.language}-u-nu-latn`;
  const cancel = useCancelTrialRequest();
  const isParent = useAppSelector(selectCurrentUser)?.type === 'Parent';
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const awaiting = request.status === 'awaiting_approval';
  // Waiting for someone: an instructor, or our team for a trial past the limit
  const pending = request.status === 'pending' || awaiting;
  const unmatched = request.status === 'unmatched';
  const booked = request.status === 'booked';
  const refused = request.status === 'refused';

  const asked = awaiting
    ? t('TRIAL.EXCEPTION.WAITING')
    : booked && request.tutor
      ? t('TRIAL.REQUESTS.WITH_TUTOR', { name: request.tutor.first_name })
      : request.dispatch === 'direct' && request.tutor
        ? t('TRIAL.REQUESTS.ASKED_TUTOR', { name: request.tutor.first_name })
        : request.from_team
          ? t('TRIAL.REQUESTS.TEAM_FINDING')
          : t('TRIAL.REQUESTS.ASKED', { count: request.offers_count });
  const Icon = pending
    ? HourglassTopRounded
    : booked
      ? EventAvailableRounded
      : unmatched
        ? SearchOffRounded
        : BlockRounded;

  const doCancel = async () => {
    if (request.from_team) return;
    setError(null);
    try {
      await cancel.mutateAsync(request);
    } catch (err) {
      setError(bookingErrorMessage(err, t('TRIAL.REQUESTS.CANCEL_ERROR')));
      setConfirming(false);
    }
  };

  // Back to the wizard with the same course (and child) already chosen; an
  // extra trial our team approved keeps its approval
  const pickAgain = () => {
    if (request.from_team) return;
    const childId = isParent ? request.student?.id : undefined;
    saveDraft(pickAgainDraft(request, childId));
  };

  return (
    <li className={`trial-req trial-req--${request.status}`}>
      <span className="trial-req__icon" aria-hidden="true">
        <Icon />
      </span>
      <div className="trial-req__body">
        <div className="trial-req__top">
          <span
            className={`trial-req__status trial-req__status--${request.status}`}
          >
            {t(`TRIAL.REQUESTS.STATUS.${request.status.toUpperCase()}`)}
          </span>
          {showStudent && request.student && (
            <span className="trial-req__student">
              {request.student.first_name}
            </span>
          )}
        </div>
        <p className="trial-req__course" dir="auto">
          {request.grade_subject?.full_course_name}
          {request.exam_board ? ` · ${request.exam_board.name}` : ''}
        </p>
        <p className="trial-req__meta">
          {[
            request.start_time &&
              withClock(formatSlot(request.start_time, locale), locale),
            !refused && request.status !== 'cancelled' && asked,
          ]
            .filter(Boolean)
            .join(' · ')}
        </p>
        {!awaiting && pending && request.pending_until && (
          <p className="trial-req__deadline">
            {t('TRIAL.SENT.BY', {
              time: withClock(
                formatSlot(request.pending_until, locale),
                locale,
              ),
            })}
          </p>
        )}
        {unmatched && (
          <p className="trial-req__deadline">
            {t(
              `TRIAL.REQUESTS.REASON.${(request.unmatched_reason ?? 'no_candidates').toUpperCase()}`,
            )}
          </p>
        )}
        {unmatched && !request.from_team && (
          <SuggestedTimes request={request} />
        )}
        {refused && (
          <p className="trial-req__deadline" dir="auto">
            {request.exception_reply
              ? t('TRIAL.REQUESTS.TEAM_REPLY', {
                  reply: request.exception_reply,
                })
              : t('TRIAL.REQUESTS.REFUSED_HINT')}
          </p>
        )}
        {error && (
          <Alert severity="error" className="trial-req__error">
            {error}
          </Alert>
        )}
      </div>
      <div className="trial-req__actions">
        {booked && (
          <Button
            component={Link}
            to="/my_sessions"
            variant="outlined"
            size="small"
          >
            {t('TRIAL_OFFERS.OPEN_SESSIONS')}
          </Button>
        )}
        {unmatched && (
          <Button
            component={Link}
            to="/trial"
            onClick={pickAgain}
            variant="contained"
            size="small"
            startIcon={<ScheduleSendRounded />}
          >
            {t('TRIAL.REQUESTS.PICK_AGAIN')}
          </Button>
        )}
        {!request.actionable ? null : confirming ? (
          <>
            <Button
              size="small"
              color="error"
              variant="outlined"
              disabled={cancel.isPending}
              onClick={doCancel}
            >
              {t('TRIAL.REQUESTS.CANCEL_CONFIRM')}
            </Button>
            <Button
              size="small"
              variant="text"
              disabled={cancel.isPending}
              onClick={() => setConfirming(false)}
            >
              {t('TRIAL.REQUESTS.KEEP')}
            </Button>
          </>
        ) : (
          <Button
            size="small"
            variant="text"
            color="inherit"
            onClick={() => setConfirming(true)}
          >
            {t('TRIAL.REQUESTS.CANCEL')}
          </Button>
        )}
      </div>
    </li>
  );
};

export default TrialRequestsCard;
