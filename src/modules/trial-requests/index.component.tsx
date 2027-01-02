import { FC, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Alert, Button, Skeleton } from '@mui/material';
import {
  AttachFileRounded,
  EventAvailableRounded,
  EventBusyRounded,
  FormatQuoteRounded,
  InboxRounded,
  TimerOutlined,
} from '@mui/icons-material';

import { useRtlClass } from '../../assets/utils/utils';
import {
  useAcceptTrialOffer,
  useDeclineTrialOffer,
  isBeingBooked,
  useTrialOffers,
  type TrialOffer,
  type TrialOfferTab,
} from '../../hooks/useTrial';
import { bookingErrorMessage } from '../../hooks/useSessions';
import LineTabs from '../../component/line-tabs/line-tabs.component';
import RequestCard, {
  AnswerBar,
} from '../../component/request-card/request-card.component';
import type { Row } from '../../component/request-card/settled';
import {
  useSettled,
  type Waiting,
} from '../../component/request-card/useSettled';
import { formatSlot, formatTime } from '../trial/trial.types';
import { isLateOffer } from './late-offer';

import { clockLabel } from '../../lib/clock-names';
import '../sessions/dashboard-shell.styles.scss';

/**
 * A tutor's free-trial requests: families who asked for them, or for
 * whoever is free first, and those our team sends for a family. Each shows the student's first name and course,
 * the time in the tutor's zone, whether it is on their calendar, the
 * family's note and files, and the deadline, with Accept and Decline. An
 * answered card says what happened, then folds away. Emails and the
 * support chat link here (/trial_requests).
 */
const TrialRequestsPage: FC = () => {
  const { t, i18n } = useTranslation();
  const rtlClass = useRtlClass();
  const [tab, setTab] = useState<TrialOfferTab>('pending');
  const pending = useTrialOffers('pending');
  const answered = useTrialOffers('answered', tab === 'answered');
  const waiting = useSettled(pending.data ?? []);
  const shown = tab === 'pending' ? pending : answered;
  const rows: Row<TrialOffer>[] =
    tab === 'pending'
      ? waiting.rows
      : (answered.data ?? []).map((item) => ({ item }));

  const open = (next: TrialOfferTab) => {
    if (next === 'answered') waiting.openAnswered();
    else waiting.leaveAnswered();
    setTab(next);
  };

  return (
    <section className={`trial-offers dashboard-page ${rtlClass}`}>
      <header className="dashboard-header">
        <div className="container dashboard-header__inner">
          <div className="dashboard-header__text">
            <h1 className="dashboard-header__title">
              {t('TRIAL_OFFERS.TITLE')}
            </h1>
            <p className="dashboard-header__subtitle">
              {t('TRIAL_OFFERS.SUBTITLE', { tz: clockLabel(i18n.language) })}
            </p>
          </div>
        </div>
      </header>

      <div className="container dashboard-page__body">
        <LineTabs
          label={t('TRIAL_OFFERS.TITLE')}
          value={tab}
          onChange={open}
          tabs={[
            {
              key: 'pending',
              label: t('TRIAL_OFFERS.TABS.PENDING'),
              count: waiting.waiting,
              urgent: true,
            },
            {
              key: 'answered',
              label: t('TRIAL_OFFERS.TABS.ANSWERED'),
              count: waiting.news,
              fresh: true,
            },
          ]}
        />

        {shown.isLoading && (
          <div>
            <Skeleton variant="rounded" height={160} />
          </div>
        )}

        {shown.isError && (
          <Alert severity="error">{t('TRIAL_OFFERS.ERROR_LOADING')}</Alert>
        )}

        {shown.data && rows.length === 0 && (
          <div className="rq-empty">
            <InboxRounded aria-hidden="true" />
            <p>
              {tab === 'pending'
                ? t('TRIAL_OFFERS.EMPTY')
                : t('TRIAL_OFFERS.EMPTY_ANSWERED')}
            </p>
            {tab === 'pending' && (
              <Button
                component={Link}
                to="/availability/preferences"
                variant="outlined"
              >
                {t('TRIAL_OFFERS.MORE_STUDENTS')}
              </Button>
            )}
          </div>
        )}

        {rows.length > 0 && (
          <ul key={tab} className="rq-list">
            {rows.map((row) => (
              <OfferCard
                key={row.item.id}
                row={row}
                waiting={waiting}
                onSeeAnswered={() => open('answered')}
              />
            ))}
          </ul>
        )}
      </div>
    </section>
  );
};

interface OfferCardProps {
  row: Row<TrialOffer>;
  waiting: Waiting<TrialOffer>;
  onSeeAnswered: () => void;
}

const OfferCard: FC<OfferCardProps> = ({ row, waiting, onSeeAnswered }) => {
  const { t, i18n } = useTranslation();
  const locale = `${i18n.language}-u-nu-latn`;
  const offer = row.item;
  const accept = useAcceptTrialOffer();
  const decline = useDeclineTrialOffer();
  const [error, setError] = useState<string | null>(null);
  const pending = offer.status === 'pending';
  // Past its answer-by time but not closed yet: Decline only, since the
  // backend refuses a late acceptance
  const late = isLateOffer(offer, new Date());
  const name = offer.student.first_name;

  const answer = async (kind: 'accept' | 'decline', reason?: string) => {
    setError(null);
    try {
      if (kind === 'accept') {
        const taken = await accept.mutateAsync({ offer });
        waiting.settle(
          offer,
          'accepted',
          t(
            `REQUEST_CARD.TRIAL_${isBeingBooked(taken) ? 'CONFIRMING' : 'ACCEPTED'}`,
            {
              name,
              when: formatSlot(offer.start_time, locale),
            },
          ),
        );
      } else {
        await decline.mutateAsync({ offer, reason });
        waiting.settle(
          offer,
          'declined',
          t('REQUEST_CARD.TRIAL_DECLINED', { name }),
        );
      }
    } catch (err) {
      const message = bookingErrorMessage(err, t('TRIAL_OFFERS.ERROR'));
      setError(message);
      waiting.refuse(offer, message);
    }
  };

  const day = (options: Intl.DateTimeFormatOptions) =>
    new Date(offer.start_time).toLocaleDateString(locale, options);
  const course = offer.exam_board
    ? `${offer.grade_subject.full_course_name} · ${offer.exam_board.name}`
    : offer.grade_subject.full_course_name;

  return (
    <RequestCard
      {...row}
      tile={
        <>
          <span>{day({ weekday: 'short' })}</span>
          <strong>{day({ day: 'numeric' })}</strong>
          <span>{day({ month: 'short' })}</span>
        </>
      }
      title={name}
      chips={
        pending ? (
          <span
            className={`rq__chip rq__chip--${offer.on_calendar ? 'good' : 'warn'}`}
          >
            {offer.on_calendar ? (
              <EventAvailableRounded />
            ) : (
              <EventBusyRounded />
            )}
            {offer.on_calendar
              ? t('TRIAL_OFFERS.ON_CALENDAR')
              : t('TRIAL_OFFERS.OFF_CALENDAR')}
          </span>
        ) : (
          <span
            className={`rq__chip${offer.status === 'accepted' && !isBeingBooked(offer) ? ' rq__chip--good' : ''}`}
          >
            {isBeingBooked(offer)
              ? t('TRIAL_OFFERS.STATUS.CONFIRMING')
              : offer.from_team && offer.status === 'withdrawn'
                ? t('TRIAL_OFFERS.STATUS.TEAM_WITHDRAWN')
                : t(`TRIAL_OFFERS.STATUS.${offer.status.toUpperCase()}`)}
          </span>
        )
      }
      movedTo={{ label: t('REQUEST_CARD.SEE'), onOpen: onSeeAnswered }}
      fresh={!pending && waiting.answered.includes(offer.id)}
      quiet={!pending}
      footer={
        pending ? (
          <>
            <p className={`rq__deadline${late ? ' rq__deadline--late' : ''}`}>
              <TimerOutlined />
              {late
                ? t('TRIAL_OFFERS.LATE')
                : t('TRIAL_OFFERS.ANSWER_BY', {
                    time: formatSlot(offer.expires_at, locale),
                  })}
            </p>
            <AnswerBar
              onAccept={late ? undefined : () => answer('accept')}
              onDecline={(reason) => answer('decline', reason)}
              sending={
                accept.isPending
                  ? 'accept'
                  : decline.isPending
                    ? 'decline'
                    : null
              }
              error={error}
            />
          </>
        ) : (
          offer.status === 'accepted' &&
          !isBeingBooked(offer) && (
            <Button component={Link} to="/my_sessions" size="small">
              {t('TRIAL_OFFERS.OPEN_SESSIONS')}
            </Button>
          )
        )
      }
    >
      <p className="rq__strong">
        <bdi>
          {formatTime(offer.start_time, locale)} –{' '}
          {formatTime(offer.end_time, locale)}
        </bdi>
        {' · '}
        <bdi>{course}</bdi>
      </p>
      <p className="rq__muted">
        {t(`TRIAL_OFFERS.DISPATCH.${offer.dispatch.toUpperCase()}`)}
        {!offer.on_calendar &&
          pending &&
          !late &&
          ` ${t('TRIAL_OFFERS.OFF_HINT')}`}
      </p>
      {offer.note && (
        <blockquote className="rq__note">
          <FormatQuoteRounded aria-hidden="true" />
          <bdi>{offer.note}</bdi>
        </blockquote>
      )}
      {!!offer.files?.length && (
        <div className="rq__files">
          <span className="rq__muted">
            {t(
              offer.from_team
                ? 'TRIAL_OFFERS.TEAM_FILES'
                : 'TRIAL_OFFERS.FILES',
            )}
          </span>
          {offer.files.map((file) => (
            <a
              key={file.url}
              href={file.url}
              target="_blank"
              rel="noopener noreferrer"
            >
              <AttachFileRounded aria-hidden="true" />
              <span dir="auto">{file.filename}</span>
            </a>
          ))}
        </div>
      )}
      {!pending && offer.reason && (
        <p className="rq__muted">
          {offer.status === 'declined'
            ? t('TRIAL_OFFERS.YOUR_REASON', { reason: offer.reason })
            : offer.reason}
        </p>
      )}
    </RequestCard>
  );
};

export default TrialRequestsPage;
