import { FC, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useSearchParams } from 'react-router-dom';
import { Alert, Button, CircularProgress, Skeleton } from '@mui/material';
import {
  CalendarMonthRounded,
  CheckCircleRounded,
  EventRepeatRounded,
  FormatQuoteRounded,
  InboxRounded,
  PauseCircleOutlineRounded,
  TimerOutlined,
  UndoRounded,
} from '@mui/icons-material';

import { hoursChange } from '../../modals/schedule-change-modal/change-times';
import { lengthLabel, weeklyHoursPicked } from '../buy/pick-times';
import { useAppSelector } from '../../redux/store';
import { selectCurrentUser } from '../../redux/user/user.selectors';
import { formatDay } from '../../lib/format-instant';
import { useRtlClass } from '../../assets/utils/utils';
import {
  changeErrorMessage,
  remainingOptions,
  useAnswerMove,
  useRescheduleRequests,
  useWithdrawMove,
  type RequestBox,
  type RescheduleRequest,
} from '../../hooks/useSessionChanges';
import {
  useAnswerScheduleChange,
  useScheduleChangeRequests,
  useWithdrawScheduleChange,
  weeklyPatternLabel,
  type ScheduleChangeRequest,
} from '../../hooks/useScheduleChanges';
import {
  isCurrentPause,
  useFreezes,
  type PackageFreeze,
} from '../../hooks/useFreezes';
import PauseActions from '../../component/pause-status/pause-actions.component';
import PauseResult from '../../component/pause-status/pause-result.component';
import { formatSlot } from '../trial/trial.types';
import { isOpenTrial, useTrialRequests } from '../../hooks/useTrial';
import LineTabs from '../../component/line-tabs/line-tabs.component';
import RequestCard, {
  AnswerBar,
} from '../../component/request-card/request-card.component';
import type { Row } from '../../component/request-card/settled';
import {
  useSettled,
  type Waiting,
} from '../../component/request-card/useSettled';
import { TrialRequestRow } from '../trial/trial-requests-card.component';

import { clockLabel } from '../../lib/clock-names';
import ClockNote from '../../component/clock-note/clock-note.component';
import '../sessions/dashboard-shell.styles.scss';
import '../trial/trial-requests-card.styles.scss';

type View = 'inbox' | 'sent' | 'history' | 'trials' | 'pauses';

type Entry =
  | { kind: 'move'; row: Row<RescheduleRequest> }
  | { kind: 'weekly'; row: Row<ScheduleChangeRequest> };

/** When it was answered; one that lapsed counts from when it was sent */
const answeredAt = (request: RescheduleRequest | ScheduleChangeRequest) =>
  new Date(request.responded_at ?? request.created_at).getTime();

/** A box's proposals of both kinds, the ones just answered folding away */
const useBox = (box: RequestBox) => {
  const moves = useRescheduleRequests(box, 'pending');
  const weekly = useScheduleChangeRequests(box, 'pending');
  const moveRows = useSettled(moves.data ?? []);
  const weeklyRows = useSettled(weekly.data ?? []);
  const both = [moveRows, weeklyRows];
  return {
    loading: moves.isLoading || weekly.isLoading,
    failed: moves.isError || weekly.isError,
    moves: moveRows,
    weekly: weeklyRows,
    waiting: moveRows.waiting + weeklyRows.waiting,
    news: moveRows.news + weeklyRows.news,
    openAnswered: () => both.forEach((rows) => rows.openAnswered()),
    leaveAnswered: () => both.forEach((rows) => rows.leaveAnswered()),
  };
};

/** Answered on either side: both boxes together */
const useHistory = (enabled: boolean) => {
  const lists = [
    useRescheduleRequests('inbox', 'answered', enabled),
    useRescheduleRequests('sent', 'answered', enabled),
  ];
  const weekly = [
    useScheduleChangeRequests('inbox', 'answered', enabled),
    useScheduleChangeRequests('sent', 'answered', enabled),
  ];
  const rows = <T,>(queries: { data?: T[] }[]): Row<T>[] =>
    queries.flatMap((query) => (query.data ?? []).map((item) => ({ item })));
  return {
    loading: [...lists, ...weekly].some((query) => query.isLoading),
    failed: [...lists, ...weekly].some((query) => query.isError),
    moves: rows<RescheduleRequest>(lists),
    weekly: rows<ScheduleChangeRequest>(weekly),
  };
};

/**
 * Proposals between a family and a tutor: to move one lesson to one of up
 * to three times, or to change a package's weekly times. "Needs your
 * answer" lists what the other side proposed; "Sent" what this side did;
 * "History" what was answered. Emails and chat notices link here. A
 * family also has "Free trials": the ones they asked for and the ones our
 * team is arranging, those still waiting first. "Pauses" lists the courses
 * paused, for both sides: a pause needs no answer, so it has a tab of its own.
 */
const RequestsPage: FC = () => {
  const { t, i18n } = useTranslation();
  const rtlClass = useRtlClass();
  // `?view=trials`: the home's card opens the free trials
  const [params] = useSearchParams();
  const [chosen, setChosen] = useState<View | null>(() =>
    params.get('view') === 'trials' ? 'trials' : null,
  );
  const currentUser = useAppSelector(selectCurrentUser);
  const isFamily = !!currentUser && currentUser.type !== 'Tutor';
  const isParent = currentUser?.type === 'Parent';
  // A parent sees every child's, named
  const trials = useTrialRequests({ allChildren: isParent, enabled: isFamily });
  const openTrials = (trials.data ?? []).filter(isOpenTrial);
  const trialList = [
    ...openTrials,
    ...(trials.data ?? []).filter((request) => !isOpenTrial(request)),
  ];
  const pauses = useFreezes();
  const pauseList = pauses.data ?? [];
  const inbox = useBox('inbox');
  const sent = useBox('sent');
  // Nothing to answer but a trial on its way: that is what they came to see
  const view: View =
    chosen ??
    (!inbox.loading && inbox.waiting === 0 && openTrials.length > 0
      ? 'trials'
      : 'inbox');
  const history = useHistory(view === 'history');
  const box = view === 'sent' ? sent : inbox;
  const onTrials = view === 'trials';
  const onPauses = view === 'pauses';
  const { loading, failed } = onTrials
    ? { loading: trials.isLoading, failed: trials.isError }
    : onPauses
      ? { loading: pauses.isLoading, failed: pauses.isError }
      : view === 'history'
        ? history
        : box;
  const answers: Entry[] = [
    ...(view === 'history' ? history.moves : box.moves.rows).map((row) => ({
      kind: 'move' as const,
      row,
    })),
    ...(view === 'history' ? history.weekly : box.weekly.rows).map((row) => ({
      kind: 'weekly' as const,
      row,
    })),
  ];
  // The latest answer first, whichever kind and whoever asked
  if (view === 'history')
    answers.sort((a, b) => answeredAt(b.row.item) - answeredAt(a.row.item));
  const list = onTrials || onPauses ? [] : answers;
  const shown = onTrials ? trialList : onPauses ? pauseList : list;
  const empty = !loading && !failed && shown.length === 0;

  const open = (next: View) => {
    [inbox, sent].forEach((each) =>
      next === 'history' ? each.openAnswered() : each.leaveAnswered(),
    );
    setChosen(next);
  };
  const seeHistory = () => open('history');

  return (
    <section className={`requests dashboard-page ${rtlClass}`}>
      <header className="dashboard-header">
        <div className="container dashboard-header__inner">
          <div className="dashboard-header__text">
            <h1 className="dashboard-header__title">
              {t('SESSION_CHANGES.REQUESTS.TITLE')}
            </h1>
            <p className="dashboard-header__subtitle">
              {t(
                isFamily
                  ? 'SESSION_CHANGES.REQUESTS.SUBTITLE_FAMILY'
                  : 'SESSION_CHANGES.REQUESTS.SUBTITLE',
                { tz: clockLabel(i18n.language) },
              )}
            </p>
          </div>
        </div>
      </header>

      <div className="container dashboard-page__body">
        {isFamily && <ClockNote line />}
        <LineTabs
          label={t('SESSION_CHANGES.REQUESTS.TITLE')}
          value={view}
          onChange={open}
          tabs={[
            {
              key: 'inbox',
              label: t('SESSION_CHANGES.REQUESTS.TABS.INBOX'),
              count: inbox.waiting,
              urgent: true,
            },
            ...(isFamily
              ? [
                  {
                    key: 'trials' as const,
                    label: t('TRIAL.REQUESTS.SECTION'),
                    count: openTrials.length,
                  },
                ]
              : []),
            {
              key: 'sent',
              label: t('SESSION_CHANGES.REQUESTS.TABS.SENT'),
              count: sent.waiting,
            },
            {
              key: 'pauses',
              label: t('SESSION_CHANGES.REQUESTS.TABS.PAUSES'),
              count: pauseList.filter(isCurrentPause).length,
            },
            {
              key: 'history',
              label: t('SESSION_CHANGES.REQUESTS.TABS.HISTORY'),
              count: inbox.news + sent.news,
              fresh: true,
            },
          ]}
        />

        {loading && (
          <div>
            <Skeleton variant="rounded" height={160} />
          </div>
        )}

        {failed && (
          <Alert severity="error">
            {t('SESSION_CHANGES.REQUESTS.ERROR_LOADING')}
          </Alert>
        )}

        {empty && (
          <div className="rq-empty">
            <InboxRounded aria-hidden="true" />
            <p>{t(`SESSION_CHANGES.REQUESTS.EMPTY.${view.toUpperCase()}`)}</p>
            <Button
              component={Link}
              to={onTrials ? '/trial' : '/my_sessions'}
              variant="outlined"
            >
              {t(
                onTrials
                  ? 'TRIAL.REQUESTS.ASK_ONE'
                  : 'TRIAL_OFFERS.OPEN_SESSIONS',
              )}
            </Button>
          </div>
        )}

        {!loading && list.length > 0 && (
          <ul key={view} className="rq-list">
            {list.map((entry) =>
              entry.kind === 'move' ? (
                <MoveCard
                  key={`move-${entry.row.item.id}`}
                  row={entry.row}
                  waiting={entry.row.item.mine ? sent.moves : inbox.moves}
                  onSeeHistory={seeHistory}
                />
              ) : (
                <WeeklyCard
                  key={`weekly-${entry.row.item.id}`}
                  row={entry.row}
                  waiting={entry.row.item.mine ? sent.weekly : inbox.weekly}
                  onSeeHistory={seeHistory}
                />
              ),
            )}
          </ul>
        )}
        {!loading && onPauses && pauseList.length > 0 && (
          <ul className="rq-list">
            {pauseList.map((pause) => (
              <PauseCard key={pause.id} pause={pause} showStudent={isParent} />
            ))}
          </ul>
        )}
        {onTrials && trialList.length > 0 && (
          <section
            className="trial-reqs"
            aria-label={t('TRIAL.REQUESTS.SECTION')}
          >
            <ul className="trial-reqs__list">
              {trialList.map((request) => (
                <TrialRequestRow
                  key={request.id}
                  request={request}
                  showStudent={isParent}
                />
              ))}
            </ul>
          </section>
        )}
      </div>
    </section>
  );
};

/** Who the proposal is about, for this viewer: the other person */
const useCounterpart = () => {
  const currentUser = useAppSelector(selectCurrentUser);
  return (session: {
    tutor?: { id: number; first_name: string; last_name: string };
    student?: { id: number; first_name: string; last_name: string };
  }) => {
    const other =
      session.tutor?.id === currentUser?.id ? session.student : session.tutor;
    return `${other?.first_name ?? ''} ${other?.last_name ?? ''}`.trim();
  };
};

const statusTone = (status: string) =>
  ['accepted', 'approved'].includes(status)
    ? ' rq__chip--good'
    : ['declined', 'expired'].includes(status)
      ? ' rq__chip--warn'
      : '';

const StatusChip: FC<{ status: string }> = ({ status }) => {
  const { t } = useTranslation();
  if (status === 'pending') return null;
  return (
    <span className={`rq__chip${statusTone(status)}`}>
      {t(`SESSION_CHANGES.STATUS.${status.toUpperCase()}`)}
    </span>
  );
};

const Deadline: FC<{ at: string }> = ({ at }) => {
  const { t, i18n } = useTranslation();
  return (
    <p className="rq__deadline">
      <TimerOutlined />
      {t('TRIAL_OFFERS.ANSWER_BY', {
        time: formatSlot(at, `${i18n.language}-u-nu-latn`),
      })}
    </p>
  );
};

const WithdrawButton: FC<{ sending: boolean; onClick: () => void }> = ({
  sending,
  onClick,
}) => {
  const { t } = useTranslation();
  return (
    <Button
      variant="outlined"
      color="inherit"
      startIcon={
        sending ? (
          <CircularProgress size={16} color="inherit" />
        ) : (
          <UndoRounded />
        )
      }
      disabled={sending}
      onClick={onClick}
    >
      {t('SESSION_CHANGES.REQUESTS.WITHDRAW')}
    </Button>
  );
};

const OpenSessions: FC = () => {
  const { t } = useTranslation();
  return (
    <Button component={Link} to="/my_sessions" size="small">
      {t('TRIAL_OFFERS.OPEN_SESSIONS')}
    </Button>
  );
};

interface CardProps<T extends { id: number }> {
  row: Row<T>;
  waiting: Waiting<T>;
  onSeeHistory: () => void;
}

const MoveCard: FC<CardProps<RescheduleRequest>> = ({
  row,
  waiting,
  onSeeHistory,
}) => {
  const { t, i18n } = useTranslation();
  const locale = `${i18n.language}-u-nu-latn`;
  const counterpart = useCounterpart();
  const request = row.item;
  const answer = useAnswerMove();
  const withdraw = useWithdrawMove();
  const [error, setError] = useState<string | null>(null);
  const [options, setOptions] = useState(request.options);
  // One time only: nothing to choose
  const [picked, setPicked] = useState<string | null>(
    request.options.length === 1 ? request.options[0].start_time : null,
  );
  const pending = request.status === 'pending';
  const current = formatSlot(request.original_start_time, locale);

  const failed = (err: unknown) => {
    const left = remainingOptions(err);
    if (left) {
      setOptions(left);
      setPicked(left.length === 1 ? left[0].start_time : null);
    }
    const message = changeErrorMessage(
      err,
      t('SESSION_CHANGES.MOVE.ERROR_ANSWER'),
    );
    setError(message);
    // Other times left: still theirs to answer. None: it closed
    if (!left) waiting.refuse(request, message);
    else if (left.length === 0)
      waiting.refuse(request, t('REQUEST_CARD.MOVE_TAKEN', { when: current }));
  };
  const accept = async () => {
    if (!picked) return;
    setError(null);
    try {
      await answer.mutateAsync({
        requestId: request.id,
        answer: 'accept',
        startTime: picked,
      });
      waiting.settle(
        request,
        'accepted',
        t('REQUEST_CARD.MOVE_ACCEPTED', { when: formatSlot(picked, locale) }),
      );
    } catch (err) {
      failed(err);
    }
  };
  const decline = async (reason: string) => {
    setError(null);
    try {
      await answer.mutateAsync({
        requestId: request.id,
        answer: 'decline',
        reason,
      });
      waiting.settle(
        request,
        'declined',
        t('REQUEST_CARD.MOVE_DECLINED', { when: current }),
      );
    } catch (err) {
      failed(err);
    }
  };
  const takeBack = async () => {
    setError(null);
    try {
      await withdraw.mutateAsync(request.id);
      waiting.settle(request, 'withdrawn', t('REQUEST_CARD.WITHDRAWN'));
    } catch (err) {
      failed(err);
    }
  };

  return (
    <RequestCard
      {...row}
      tile={<EventRepeatRounded aria-hidden="true" />}
      title={
        request.mine
          ? t('SESSION_CHANGES.REQUESTS.YOU_ASKED', {
              name: counterpart(request.session),
            })
          : t('SESSION_CHANGES.REQUESTS.ASKS', {
              name: request.proposed_by.first_name,
            })
      }
      chips={
        <>
          <span className="rq__chip">
            {t('SESSION_CHANGES.REQUESTS.KIND.MOVE')}
          </span>
          <StatusChip status={request.status} />
        </>
      }
      movedTo={{ label: t('REQUEST_CARD.SEE'), onOpen: onSeeHistory }}
      fresh={!pending && waiting.answered.includes(request.id)}
      quiet={!pending}
      footer={
        pending ? (
          <>
            <Deadline at={request.expires_at} />
            {request.can_answer && (
              <AnswerBar
                onAccept={accept}
                acceptDisabled={!picked}
                onDecline={decline}
                sending={
                  answer.isPending ? (answer.variables?.answer ?? null) : null
                }
                error={error}
              />
            )}
            {request.can_withdraw && (
              <WithdrawButton sending={withdraw.isPending} onClick={takeBack} />
            )}
          </>
        ) : (
          request.status === 'accepted' && <OpenSessions />
        )
      }
    >
      <p>
        <bdi>{request.session.grade_subject?.full_course_name}</bdi>
      </p>
      <p className="rq__muted">
        {t(
          pending ? 'SESSION_CHANGES.MOVE.CURRENT' : 'SESSION_CHANGES.MOVE.WAS',
          { when: current },
        )}
      </p>
      {request.note && (
        <blockquote className="rq__note">
          <FormatQuoteRounded aria-hidden="true" />
          <bdi>{request.note}</bdi>
        </blockquote>
      )}
      {pending && request.can_answer && options.length > 1 && (
        <p>{t('SESSION_CHANGES.MOVE.PICK_ONE')}</p>
      )}
      {pending &&
        (request.can_answer ? (
          <div
            className="rq__options"
            role="radiogroup"
            aria-label={t('SESSION_CHANGES.MOVE.PICK_ONE')}
          >
            {options.map(({ start_time: time }) => (
              <button
                key={time}
                type="button"
                role="radio"
                aria-checked={picked === time}
                className={`rq__option${picked === time ? ' is-on' : ''}`}
                disabled={answer.isPending}
                onClick={() => setPicked(time)}
              >
                <CheckCircleRounded aria-hidden="true" />
                {formatSlot(time, locale)}
              </button>
            ))}
          </div>
        ) : (
          <div className="rq__options">
            {options.map(({ start_time: time }) => (
              <span key={time} className="rq__option rq__option--plain">
                {formatSlot(time, locale)}
              </span>
            ))}
          </div>
        ))}
      {request.status === 'accepted' && request.chosen_start_time && (
        <p className="rq__strong">
          {t('SESSION_CHANGES.MOVE.MOVED_TO', {
            when: formatSlot(request.chosen_start_time, locale),
          })}
        </p>
      )}
      {request.status === 'declined' && request.decline_reason && (
        <p>
          {t('SESSION_CHANGES.REQUESTS.REASON', {
            reason: request.decline_reason,
          })}
        </p>
      )}
      {error && request.can_withdraw && <Alert severity="error">{error}</Alert>}
    </RequestCard>
  );
};

/** A course paused, coming up, running or over, and what came back after it */
const PauseCard: FC<{ pause: PackageFreeze; showStudent: boolean }> = ({
  pause,
  showStudent,
}) => {
  const { t, i18n } = useTranslation();
  const locale = `${i18n.language}-u-nu-latn`;
  const counterpart = useCounterpart();
  const viewer = useAppSelector(selectCurrentUser);
  const current = isCurrentPause(pause);
  const day = (iso: string) => formatDay(iso, locale);

  return (
    <RequestCard
      tone="sun"
      tile={<PauseCircleOutlineRounded aria-hidden="true" />}
      title={t('SESSION_CHANGES.REQUESTS.PAUSE.TITLE', {
        name: counterpart(pause.package),
      })}
      chips={
        <span
          className={`rq__chip${pause.status === 'active' ? ' rq__chip--warn' : ''}`}
        >
          {t(
            `SESSION_CHANGES.REQUESTS.PAUSE.STATUS.${pause.status.toUpperCase()}`,
          )}
        </span>
      }
      quiet={!current}
      footer={
        current && viewer?.type !== 'Tutor' ? (
          <PauseActions pause={pause} studentId={pause.package.student?.id} />
        ) : undefined
      }
    >
      <p>
        <bdi>{pause.package.grade_subject?.full_course_name}</bdi>
        {showStudent && pause.package.student?.first_name && (
          <>
            {' · '}
            {t('FAMILY.FOR', { name: pause.package.student.first_name })}
          </>
        )}
      </p>
      <p className="rq__strong">
        {t('SESSION_CHANGES.REQUESTS.PAUSE.DATES', {
          count: pause.days,
          from: day(pause.starts_on),
          to: day(pause.ends_on),
        })}
      </p>
      {current && (
        <p className="rq__muted">
          {t('SESSION_CHANGES.REQUESTS.PAUSE.BACK_ON', {
            day: day(pause.resumes_on),
          })}
        </p>
      )}
      {/* Why is between the family and us: the tutor sees only their note */}
      {pause.reason && viewer?.type !== 'Tutor' && (
        <p className="rq__muted">
          {t('SESSION_CHANGES.REQUESTS.REASON', {
            reason: t(
              `SESSION_CHANGES.FREEZE.REASONS.${pause.reason.toUpperCase()}`,
            ),
          })}
        </p>
      )}
      {pause.note && (
        <blockquote className="rq__note">
          <FormatQuoteRounded aria-hidden="true" />
          <bdi>{pause.note}</bdi>
        </blockquote>
      )}
      <PauseResult pause={pause} />
    </RequestCard>
  );
};

const WeeklyCard: FC<CardProps<ScheduleChangeRequest>> = ({
  row,
  waiting,
  onSeeHistory,
}) => {
  const { t, i18n } = useTranslation();
  const locale = `${i18n.language}-u-nu-latn`;
  const counterpart = useCounterpart();
  const request = row.item;
  const answer = useAnswerScheduleChange();
  const withdraw = useWithdrawScheduleChange();
  const [error, setError] = useState<string | null>(null);
  const pending = request.status === 'pending';
  const minutes = (count: number) =>
    t('MYSESSIONS.MAIN.CARD.MINUTES_COUNT', { count });
  // A new student's first weekly times, picked when the family bought
  const first = request.kind === 'first_times';
  // Asked of the tutor, nothing booked yet and no deadline (26 Dec 2026)
  const asked = first && !!request.asked;
  // Turned down before anything was booked: our team finds other times
  const turnedDown = first && request.booked_session_ids.length === 0;
  // Times our team changed are booked already: only a first lesson within
  // 48 hours waits for the tutor, until expires_at
  const firstShort = request.short_notice_starts?.[0];
  const deadline = formatSlot(request.expires_at, locale);
  const times = weeklyPatternLabel(request.pattern, locale, minutes);

  const act = async (
    what: 'approve' | 'decline' | 'withdraw',
    reason?: string,
  ) => {
    setError(null);
    try {
      if (what === 'withdraw') {
        await withdraw.mutateAsync(request.id);
        waiting.settle(request, 'withdrawn', t('REQUEST_CARD.WITHDRAWN'));
        return;
      }
      await answer.mutateAsync({ requestId: request.id, answer: what, reason });
      if (what === 'approve')
        waiting.settle(
          request,
          'accepted',
          t('REQUEST_CARD.WEEKLY_ACCEPTED', { times }),
        );
      else
        waiting.settle(
          request,
          'declined',
          t('REQUEST_CARD.WEEKLY_DECLINED', { times }),
        );
    } catch (err) {
      const message = changeErrorMessage(
        err,
        t('SESSION_CHANGES.WEEKLY.ERROR_ANSWER'),
      );
      setError(message);
      waiting.refuse(request, message);
    }
  };

  const title = first
    ? request.mine
      ? t(
          request.booked_session_ids.length > 0
            ? 'SESSION_CHANGES.FIRST_TIMES.YOU_SENT'
            : 'SESSION_CHANGES.FIRST_TIMES.YOU_ASKED',
          { name: counterpart(request.package) },
        )
      : t('SESSION_CHANGES.FIRST_TIMES.ASKS', {
          name:
            request.package.student?.first_name ||
            request.proposed_by.first_name,
          times,
        })
    : request.mine
      ? t('SESSION_CHANGES.REQUESTS.YOU_ASKED', {
          name: counterpart(request.package),
        })
      : t('SESSION_CHANGES.REQUESTS.ASKS', {
          name: request.proposed_by.first_name,
        });
  const sending = !answer.isPending
    ? null
    : answer.variables?.answer === 'decline'
      ? 'decline'
      : 'accept';

  return (
    <RequestCard
      {...row}
      tone="sun"
      tile={<CalendarMonthRounded aria-hidden="true" />}
      title={title}
      chips={
        <>
          <span className="rq__chip">
            {first
              ? t('SESSION_CHANGES.FIRST_TIMES.KIND')
              : t('SESSION_CHANGES.REQUESTS.KIND.WEEKLY')}
          </span>
          <StatusChip status={request.status} />
        </>
      }
      movedTo={{ label: t('REQUEST_CARD.SEE'), onOpen: onSeeHistory }}
      fresh={!pending && waiting.answered.includes(request.id)}
      quiet={!pending}
      footer={
        pending ? (
          <>
            {!first && <Deadline at={request.expires_at} />}
            {request.can_answer && (
              <AnswerBar
                acceptLabel={
                  // The same word as the line above the buttons
                  !first
                    ? t('SESSION_CHANGES.WEEKLY.APPROVE')
                    : asked
                      ? t('TRIAL_OFFERS.ACCEPT')
                      : t('SESSION_CHANGES.FIRST_TIMES.ACCEPT')
                }
                onAccept={() => act('approve')}
                onDecline={(reason) => act('decline', reason)}
                sending={sending}
                error={error}
              />
            )}
            {request.can_withdraw && (
              <WithdrawButton
                sending={withdraw.isPending}
                onClick={() => act('withdraw')}
              />
            )}
          </>
        ) : (
          request.status === 'approved' && <OpenSessions />
        )
      }
    >
      <p>
        <bdi>{request.package.grade_subject?.full_course_name}</bdi>
      </p>
      {!(first && !request.mine) && <p className="rq__strong">{times}</p>}
      {request.previous_pattern.length > 0 && (
        <p className="rq__muted">
          {t('SESSION_CHANGES.WEEKLY.INSTEAD_OF', {
            times: weeklyPatternLabel(
              request.previous_pattern,
              locale,
              minutes,
            ),
          })}
        </p>
      )}
      {!first && hoursChange(request.pattern, request.previous_pattern) && (
        <p className="rq__muted">
          {t('SESSION_CHANGES.WEEKLY.HOURS_CHANGE', {
            now: lengthLabel(
              weeklyHoursPicked(request.previous_pattern) * 60,
              t,
            ),
            next: lengthLabel(weeklyHoursPicked(request.pattern) * 60, t),
          })}
        </p>
      )}
      {!first && (
        <p className="rq__muted">
          {t('SESSION_CHANGES.WEEKLY.EFFECTIVE', {
            date: new Date(
              `${request.effective_from}T12:00:00`,
            ).toLocaleDateString(locale, {
              weekday: 'short',
              day: 'numeric',
              month: 'short',
            }),
          })}
        </p>
      )}
      {request.note && (
        <blockquote className="rq__note">
          <FormatQuoteRounded aria-hidden="true" />
          <bdi>{request.note}</bdi>
        </blockquote>
      )}
      {request.status === 'approved' && (
        <p>
          {t('SESSION_CHANGES.WEEKLY.BOOKED', {
            count: request.booked_session_ids.length,
          })}
          {request.conflicts_count > 0 &&
            ` ${t('SESSION_CHANGES.WEEKLY.CONFLICTS', { count: request.conflicts_count })}`}
        </p>
      )}
      {request.status === 'declined' && request.decline_reason && (
        <p>
          {t('SESSION_CHANGES.REQUESTS.REASON', {
            reason: request.decline_reason,
          })}
        </p>
      )}
      {first && ['declined', 'expired'].includes(request.status) && (
        <p>
          {t(
            !turnedDown
              ? 'SESSION_CHANGES.FIRST_TIMES.DECLINED'
              : request.mine
                ? 'SESSION_CHANGES.FIRST_TIMES.TURNED_DOWN'
                : 'SESSION_CHANGES.FIRST_TIMES.TURNED_DOWN_TUTOR',
          )}
        </p>
      )}
      {pending && request.can_answer && (
        <p className="rq__muted">
          {asked
            ? t('SESSION_CHANGES.FIRST_TIMES.ASKED_HINT', {
                name: request.package.student?.first_name ?? '',
              })
            : first
              ? t('SESSION_CHANGES.FIRST_TIMES.APPROVE_HINT', {
                  when: firstShort ? formatSlot(firstShort, locale) : '',
                  deadline,
                })
              : t('SESSION_CHANGES.WEEKLY.APPROVE_HINT')}
        </p>
      )}
      {pending && first && request.mine && (
        <p className="rq__muted">
          {t(
            asked
              ? 'SESSION_CHANGES.FIRST_TIMES.ASKED_WAITING'
              : 'SESSION_CHANGES.FIRST_TIMES.WAITING',
            { name: counterpart(request.package), deadline },
          )}
        </p>
      )}
      {error && request.can_withdraw && <Alert severity="error">{error}</Alert>}
    </RequestCard>
  );
};

export default RequestsPage;
