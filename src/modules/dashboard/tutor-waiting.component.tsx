import { FC, ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  ArrowForwardRounded,
  AssignmentTurnedInRounded,
  CardGiftcardRounded,
  CheckCircleRounded,
  EventRepeatRounded,
} from '@mui/icons-material';

import { useAssignmentSummary } from '../../hooks/useAssignments';
import { useRescheduleRequests } from '../../hooks/useSessionChanges';
import { useScheduleChangeRequests } from '../../hooks/useScheduleChanges';
import { useTrialOffers } from '../../hooks/useTrial';

interface TutorWaitingProps {
  /** Feedback and reports to write, listed under the counts; none: null */
  children?: ReactNode;
  /** There is something in `children`, so not everything is done */
  hasMore: boolean;
}

/**
 * What waits for the tutor's answer, first on their home page: trial
 * requests, schedule requests and homework to review, each a link to the
 * page that settles it.
 */
const TutorWaiting: FC<TutorWaitingProps> = ({ children, hasMore }) => {
  const { t } = useTranslation();
  const trials = useTrialOffers('pending');
  const moves = useRescheduleRequests('inbox', 'pending');
  const weekly = useScheduleChangeRequests('inbox', 'pending');
  const homework = useAssignmentSummary();

  const items = [
    {
      key: 'TRIALS',
      count: trials.data?.length ?? 0,
      icon: <CardGiftcardRounded />,
      to: '/trial_requests',
    },
    {
      key: 'REQUESTS',
      count: (moves.data?.length ?? 0) + (weekly.data?.length ?? 0),
      icon: <EventRepeatRounded />,
      to: '/requests',
    },
    {
      key: 'HOMEWORK',
      count: homework.data?.handed_in ?? 0,
      icon: <AssignmentTurnedInRounded />,
      to: '/homework',
    },
  ].filter((item) => item.count > 0);
  // "All done" only once everything answered, never while it loads or fails
  const known = [trials, moves, weekly, homework].every((q) => q.isSuccess);

  return (
    <>
      {items.length > 0 && (
        <ul className="td-waiting">
          {items.map((item) => (
            <li key={item.key}>
              <Link to={item.to} className="td-waiting__item">
                <span className="td-waiting__icon" aria-hidden="true">
                  {item.icon}
                </span>
                <span className="td-waiting__text">
                  {t(`TUTOR_DASHBOARD.WAITING.${item.key}`, {
                    count: item.count,
                  })}
                </span>
                <ArrowForwardRounded className="sd-flip" aria-hidden="true" />
              </Link>
            </li>
          ))}
        </ul>
      )}
      {children}
      {known && items.length === 0 && !hasMore && (
        <p className="td-ok td-ok--row">
          <CheckCircleRounded aria-hidden="true" />
          {t('TUTOR_DASHBOARD.WAITING.NONE')}
        </p>
      )}
    </>
  );
};

export default TutorWaiting;
