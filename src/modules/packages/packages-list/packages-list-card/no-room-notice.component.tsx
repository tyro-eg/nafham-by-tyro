import { FC, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Button, CircularProgress, Dialog } from '@mui/material';
import { EditCalendarRounded, EventBusyRounded } from '@mui/icons-material';
import {
  usePackageWeeklyOpenings,
  weeklyPatternLabel,
} from '../../../../hooks/useScheduleChanges';
import { buyWithPath, type NoRoomSummary } from '../../../../hooks/useNoRoom';
import { openingsState } from '../../../../lib/no-room';
import SetWeeklyTimesModal from '../../../../modals/set-weekly-times-modal/set-weekly-times-modal.component';
import NoRoomMovePanel, {
  MoveAskedLine,
  NoRoomRetry,
} from './no-room-move-panel.component';
import type { Package } from '../../../../assets/types';

interface Props {
  packageData: Package;
  summary: NoRoomSummary;
  /** Who buys for this student: the viewer, or their parent (a child's own login) */
  renewal?: 'renew' | 'ask_parent';
}

/**
 * After a hold, the tutor has no room any more (17 Dec 2026): the usual
 * times were let go (the 14-day renewal hold ended, or a long pause) and
 * the tutor has filled them all since. The same tutor comes first: with
 * hours left the family picks new weekly times with them; used up, they
 * renew and pick new times in the renew dialog. Only when the tutor has no
 * free weekly time at all must they switch. With hours left the tutors free
 * at the usual times follow, best first, and a parent asks Nafham to move
 * the hours to one. Used up, "Choose another tutor" opens the buy page on
 * the weekly times: picked first, so only tutors free then are offered.
 * A failed look at the tutor's free times is said with a retry, never taken
 * for a full tutor.
 */
const NoRoomNotice: FC<Props> = ({ packageData, summary, renewal }) => {
  const { t, i18n } = useTranslation();
  const numbers = `${i18n.language}-u-nu-latn`;
  // The tutor's own free weekly times: is staying with them still possible?
  // The same query as the card's (renewal look), so one request for both
  const openings = usePackageWeeklyOpenings(packageData.id, true, true);
  const state = openingsState(openings);
  const [picking, setPicking] = useState(false);
  // In the times window: none of the tutor's times suit, so another tutor
  const [others, setOthers] = useState(false);

  const minutes = (count: number) =>
    t('MYSESSIONS.MAIN.CARD.MINUTES_COUNT', { count });
  const usualTimes = weeklyPatternLabel(summary.usual_times, numbers, minutes);
  const tutor = summary.tutor_name || t('MYPACKAGES.NO_ROOM.YOUR_TUTOR');
  const studentId = packageData.student?.id;
  const tutorFull = state === 'full';
  const tutorFree = state === 'free';
  // Hours left and the tutor full: the tutors free at the old times show here
  const movingHere = tutorFull && summary.hours_left;
  // Bought online still: "choose another tutor" can be offered
  const sold = !!summary.buy_course_id;

  // Used up: another tutor is bought, weekly times picked first
  const chooseOther = () => {
    // A child's own login: the card's footer already asks for the parent,
    // unless the tutor is full and the footer is gone
    if (renewal === 'ask_parent')
      return tutorFull ? (
        <span className="pk-card__hold-note">
          {t('PAYMENTS.RENEW.ASK_PARENT_SHORT')}
        </span>
      ) : null;
    if (renewal !== 'renew' || !studentId) return null;
    if (!summary.buy_course_id)
      return (
        <span className="pk-card__hold-note">
          {t('MYPACKAGES.NO_ROOM.NOT_SOLD')}
        </span>
      );
    return (
      <Button
        size="small"
        variant={tutorFull ? 'contained' : 'outlined'}
        component={Link}
        to={buyWithPath({
          studentId,
          courseId: summary.buy_course_id,
          examBoardId:
            summary.exam_board_id ?? packageData.grade_subject.exam_board?.id,
        })}
        sx={{ justifySelf: 'start' }}
      >
        {t('MYPACKAGES.NO_ROOM.CHOOSE_OTHER')}
      </Button>
    );
  };

  // What the family can do with their own tutor, then the others
  const sameTutor = () => {
    if (state === 'loading') return <CircularProgress size={18} />;
    if (state === 'error')
      return (
        <NoRoomRetry
          text={t('MYPACKAGES.NO_ROOM.OPENINGS_ERROR', { tutor })}
          onRetry={() => openings.refetch()}
          alert
        />
      );
    // Said first, under the title, when the tutor is full
    if (tutorFull) return null;
    if (summary.hours_left)
      return (
        <Button
          size="small"
          variant="contained"
          startIcon={<EditCalendarRounded />}
          onClick={() => setPicking(true)}
          sx={{ justifySelf: 'start' }}
        >
          {t('MYPACKAGES.NO_ROOM.PICK_SAME', { tutor })}
        </Button>
      );
    const key =
      renewal === 'renew'
        ? 'MYPACKAGES.NO_ROOM.RENEW_SAME'
        : 'MYPACKAGES.NO_ROOM.RENEW_SAME_PARENT';
    return (
      <span className="pk-card__hold-note">
        {t(sold ? key : `${key}_NOT_SOLD`, { tutor })}
      </span>
    );
  };

  const fullWhy = summary.hours_left
    ? 'MYPACKAGES.NO_ROOM.TUTOR_FULL'
    : sold
      ? 'MYPACKAGES.NO_ROOM.TUTOR_FULL_BUY'
      : 'MYPACKAGES.NO_ROOM.TUTOR_FULL_BUY_NOT_SOLD';

  return (
    <div className="pk-card__no-room" role="status" data-testid="no-room">
      <EventBusyRounded fontSize="inherit" />
      <div className="pk-card__no-room-body">
        <strong>
          {t(
            tutorFull
              ? 'MYPACKAGES.NO_ROOM.TITLE_FULL'
              : 'MYPACKAGES.NO_ROOM.TITLE',
            { tutor },
          )}
        </strong>
        {/* The tutor is fully booked: why the family has to switch, first */}
        {tutorFull && (
          <span className="pk-card__no-room-why">{t(fullWhy, { tutor })}</span>
        )}
        <span className="pk-card__hold-note">
          {t(
            summary.reason === 'pause'
              ? 'MYPACKAGES.NO_ROOM.TEXT_PAUSE'
              : 'MYPACKAGES.NO_ROOM.TEXT_HOLD',
            { tutor, times: usualTimes },
          )}
        </span>

        {sameTutor()}

        {!summary.hours_left && state !== 'loading' && chooseOther()}

        {/* Hours left and the tutor full: move them to a tutor free then */}
        {movingHere && (
          <NoRoomMovePanel
            packageId={packageData.id}
            studentId={studentId}
            summary={summary}
            emptyText={t('MYPACKAGES.NO_ROOM.NONE')}
          />
        )}
        {!movingHere && summary.move_asked && (
          <MoveAskedLine asked={summary.move_asked} />
        )}
      </div>

      <Dialog
        maxWidth="md"
        fullWidth
        open={picking}
        onClose={() => setPicking(false)}
      >
        <SetWeeklyTimesModal
          packageData={packageData}
          handleClose={() => {
            setPicking(false);
            setOthers(false);
          }}
          extra={
            <div className="pk-card__no-room-others">
              <Button
                variant="text"
                onClick={() => setOthers((open) => !open)}
                sx={{ justifySelf: 'start' }}
              >
                {t('MYPACKAGES.NO_ROOM.NONE_SUIT_MOVE')}
              </Button>
              {/* The ranking is fetched only once this opens */}
              {others && (
                <NoRoomMovePanel
                  packageId={packageData.id}
                  studentId={studentId}
                  summary={summary}
                  intro={
                    <span className="pk-card__hold-note">
                      {t('MYPACKAGES.NO_ROOM.OR_MOVE')}
                    </span>
                  }
                  emptyText={t(
                    tutorFree
                      ? 'MYPACKAGES.NO_ROOM.NONE_OTHER'
                      : 'MYPACKAGES.NO_ROOM.NONE',
                  )}
                />
              )}
            </div>
          }
        />
      </Dialog>
    </div>
  );
};

export default NoRoomNotice;
