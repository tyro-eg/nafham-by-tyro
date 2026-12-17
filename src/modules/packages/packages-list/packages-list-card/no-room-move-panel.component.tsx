import { FC, ReactNode, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, CircularProgress } from '@mui/material';
import { useAppSelector } from '../../../../redux/store';
import { selectCurrentUser } from '../../../../redux/user/user.selectors';
import { weeklyPatternLabel } from '../../../../hooks/useScheduleChanges';
import {
  useAskToMove,
  useNoRoom,
  type NoRoomSummary,
  type NoRoomTutor,
} from '../../../../hooks/useNoRoom';
import NoRoomTutors from './no-room-tutors.component';
import './packages-list-card.styles.scss';

interface Props {
  packageId: number;
  /** The child whose hours move (the request is made for them) */
  studentId?: number;
  summary: Pick<NoRoomSummary, 'usual_times' | 'move_asked'>;
  /** Said above the list, e.g. "Or move your hours to another tutor…" */
  intro?: ReactNode;
  /** Said when no other tutor is free at the old times */
  emptyText: string;
}

/** A day in the reader's language, with Latin digits like the rest of the page */
const noRoomDay = (iso: string, language: string) =>
  new Date(iso).toLocaleDateString(`${language}-u-nu-latn`, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });

/** "You asked on … to move your hours to …" */
export const MoveAskedLine: FC<{
  asked: NonNullable<NoRoomSummary['move_asked']>;
}> = ({ asked }) => {
  const { t, i18n } = useTranslation();
  const date = noRoomDay(asked.at, i18n.language);
  return (
    <span className="pk-card__no-room-sent">
      {asked.tutor_name
        ? t('MYPACKAGES.NO_ROOM.MOVE_ASKED', { name: asked.tutor_name, date })
        : t('MYPACKAGES.NO_ROOM.MOVE_ASKED_ANY', { date })}
    </span>
  );
};

/** A look that failed, with "Try again": never taken for an empty answer */
export const NoRoomRetry: FC<{
  text: string;
  onRetry: () => void;
  /** Announced at once (the notice's own look at the tutor's times) */
  alert?: boolean;
}> = ({ text, onRetry, alert }) => {
  const { t } = useTranslation();
  return (
    <span className="pk-card__no-room-error" role={alert ? 'alert' : undefined}>
      {text}{' '}
      <Button size="small" onClick={onRetry}>
        {t('MYPACKAGES.NO_ROOM.RETRY')}
      </Button>
    </span>
  );
};

/**
 * Hours left with a tutor who has no room after a hold (17 Dec 2026): the
 * tutors free at the old times, best first, each with "Move my hours to X"
 * for a parent (a student is sent to support). Asked already, it says so
 * instead. The ranking is fetched only once this shows. Used on the package
 * card's no-room notice and in the renew dialog.
 */
const NoRoomMovePanel: FC<Props> = ({
  packageId,
  studentId,
  summary,
  intro,
  emptyText,
}) => {
  const { t, i18n } = useTranslation();
  const currentUser = useAppSelector(selectCurrentUser);
  const isParent = currentUser?.type === 'Parent';
  // Not wanted once a move was asked: nothing is offered then
  const ranking = useNoRoom(packageId, !summary.move_asked, true);
  const ask = useAskToMove();
  const [asked, setAsked] = useState<string | null>(null);

  // Asked on an earlier visit: say so, offer nothing to press again
  if (!asked && summary.move_asked)
    return <MoveAskedLine asked={summary.move_asked} />;

  const tutors = ranking.data?.tutors ?? [];
  const usualTimes = weeklyPatternLabel(
    summary.usual_times,
    `${i18n.language}-u-nu-latn`,
    (count) => t('MYSESSIONS.MAIN.CARD.MINUTES_COUNT', { count }),
  );

  const askToMove = (pick: NoRoomTutor) => {
    if (!studentId) return;
    ask.mutate(
      {
        childId: studentId,
        packageId,
        tutorId: pick.id,
        wishedTimes: t('MYPACKAGES.NO_ROOM.WISHED_TIMES', {
          times: usualTimes,
        }),
      },
      {
        onSuccess: () =>
          setAsked(`${pick.first_name} ${pick.last_name}`.trim()),
      },
    );
  };

  const action = (pick: NoRoomTutor) =>
    isParent && studentId ? (
      <Button
        size="small"
        variant="outlined"
        disabled={ask.isPending || !!asked}
        onClick={() => askToMove(pick)}
      >
        {t('MYPACKAGES.NO_ROOM.MOVE', { name: pick.first_name })}
      </Button>
    ) : null;

  return (
    <>
      {intro}
      {ranking.isPending && <CircularProgress size={18} />}
      {ranking.isError && (
        <NoRoomRetry
          text={t('MYPACKAGES.NO_ROOM.TUTORS_ERROR')}
          onRetry={() => ranking.refetch()}
        />
      )}
      {ranking.isSuccess && tutors.length === 0 && (
        <span className="pk-card__hold-note">{emptyText}</span>
      )}
      {tutors.length > 0 && (
        <>
          <NoRoomTutors tutors={tutors} action={action} />
          {/* Only a parent may ask to move the hours; a student is sent to support */}
          {!isParent && (
            <span className="pk-card__hold-note">
              {t('MYPACKAGES.NO_ROOM.ASK_SUPPORT')}
            </span>
          )}
        </>
      )}
      {asked && (
        <span className="pk-card__no-room-sent">
          {t('MYPACKAGES.NO_ROOM.MOVE_SENT', { name: asked })}
        </span>
      )}
      {ask.isError && (
        <span className="pk-card__no-room-error">
          {t('MYPACKAGES.NO_ROOM.MOVE_ERROR')}
        </span>
      )}
    </>
  );
};

export default NoRoomMovePanel;
