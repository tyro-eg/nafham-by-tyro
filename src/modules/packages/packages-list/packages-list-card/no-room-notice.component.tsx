import { FC, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Button, CircularProgress, Dialog } from '@mui/material';
import { EditCalendarRounded, EventBusyRounded } from '@mui/icons-material';
import { format, parseISO } from 'date-fns';
import { arSA } from 'date-fns/locale/ar-SA';
import { enUS } from 'date-fns/locale/en-US';
import { useAppSelector } from '../../../../redux/store';
import { selectCurrentUser } from '../../../../redux/user/user.selectors';
import {
  usePackageWeeklyOpenings,
  weeklyPatternLabel,
} from '../../../../hooks/useScheduleChanges';
import {
  buyWithPath,
  useAskToMove,
  useNoRoom,
  type NoRoomSummary,
  type NoRoomTutor,
} from '../../../../hooks/useNoRoom';
import SetWeeklyTimesModal from '../../../../modals/set-weekly-times-modal/set-weekly-times-modal.component';
import NoRoomTutors from './no-room-tutors.component';
import type { Package } from '../../../../assets/types';

const LOCALES = { ar: arSA, en: enUS };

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
 */
const NoRoomNotice: FC<Props> = ({ packageData, summary, renewal }) => {
  const { t, i18n } = useTranslation();
  const currentUser = useAppSelector(selectCurrentUser);
  const locale = LOCALES[i18n.language as 'ar' | 'en'] ?? enUS;
  const numbers = `${i18n.language}-u-nu-latn`;
  const { data, isLoading } = useNoRoom(packageData.id, summary.hours_left);
  // The tutor's own free weekly times: is staying with them still possible?
  const openings = usePackageWeeklyOpenings(
    packageData.id,
    true,
    !summary.hours_left,
  );
  const ask = useAskToMove();
  const [asked, setAsked] = useState<string | null>(null);
  const [picking, setPicking] = useState(false);
  // In the times window: none of the tutor's times suit, so another tutor
  const [others, setOthers] = useState(false);
  // Asked before (this visit or an earlier one): say so, offer nothing again
  const earlier = !asked && summary.move_asked;

  // The family already asked to move the hours (an earlier visit)
  const askedEarlier = earlier && (
    <span className="pk-card__no-room-sent">
      {earlier.tutor_name
        ? t('MYPACKAGES.NO_ROOM.MOVE_ASKED', {
            name: earlier.tutor_name,
            date: format(parseISO(earlier.at), 'PP', { locale }),
          })
        : t('MYPACKAGES.NO_ROOM.MOVE_ASKED_ANY', {
            date: format(parseISO(earlier.at), 'PP', { locale }),
          })}
    </span>
  );

  const minutes = (count: number) =>
    t('MYSESSIONS.MAIN.CARD.MINUTES_COUNT', { count });
  const usualTimes = weeklyPatternLabel(summary.usual_times, numbers, minutes);
  const tutor = summary.tutor_name || t('MYPACKAGES.NO_ROOM.YOUR_TUTOR');
  const isParent = currentUser?.type === 'Parent';
  const studentId = packageData.student?.id;
  // A failed look (the times already being settled, say) offers no new times
  const tutorFull =
    openings.isError || (openings.isSuccess && openings.data.length === 0);
  const tutorFree = openings.isSuccess && openings.data.length > 0;
  // Tutors free at the old times: only to move hours left to one (the
  // renew dialog may have cached them for a used-up package)
  const tutors = summary.hours_left ? (data?.tutors ?? []) : [];

  const askToMove = (pick: NoRoomTutor) => {
    if (!studentId) return;
    ask.mutate(
      {
        childId: studentId,
        packageId: packageData.id,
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

  const action = (pick: NoRoomTutor) => {
    if (!isParent || earlier) return null;
    return (
      <Button
        size="small"
        variant="outlined"
        disabled={ask.isPending || !!asked}
        onClick={() => askToMove(pick)}
      >
        {t('MYPACKAGES.NO_ROOM.MOVE', { name: pick.first_name })}
      </Button>
    );
  };

  // Used up: another tutor is bought, weekly times picked first
  const chooseOther = () => {
    if (renewal === 'ask_parent')
      return (
        <span className="pk-card__hold-note">
          {t('PAYMENTS.RENEW.ASK_PARENT_SHORT')}
        </span>
      );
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
    if (openings.isLoading) return <CircularProgress size={18} />;
    // Said first, under the title, when the tutor is full
    if (tutorFull) return null;
    if (summary.hours_left)
      return (
        <>
          <Button
            size="small"
            variant="contained"
            startIcon={<EditCalendarRounded />}
            onClick={() => setPicking(true)}
            sx={{ justifySelf: 'start' }}
          >
            {t('MYPACKAGES.NO_ROOM.PICK_SAME', { tutor })}
          </Button>
        </>
      );
    return (
      <span className="pk-card__hold-note">
        {t(
          renewal === 'renew'
            ? 'MYPACKAGES.NO_ROOM.RENEW_SAME'
            : 'MYPACKAGES.NO_ROOM.RENEW_SAME_PARENT',
          { tutor },
        )}
      </span>
    );
  };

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
          <span className="pk-card__no-room-why">
            {t(
              summary.hours_left
                ? 'MYPACKAGES.NO_ROOM.TUTOR_FULL'
                : 'MYPACKAGES.NO_ROOM.TUTOR_FULL_BUY',
              { tutor },
            )}
          </span>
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

        {!summary.hours_left && !openings.isLoading && chooseOther()}

        {tutorFull && summary.hours_left && isLoading && (
          <CircularProgress size={18} />
        )}
        {tutorFull && summary.hours_left && data && tutors.length === 0 && (
          <span className="pk-card__hold-note">
            {t(
              tutorFree
                ? 'MYPACKAGES.NO_ROOM.NONE_OTHER'
                : 'MYPACKAGES.NO_ROOM.NONE',
            )}
          </span>
        )}
        {tutorFull && tutors.length > 0 && (
          <NoRoomTutors tutors={tutors} action={action} />
        )}

        {askedEarlier}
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
        {tutorFull && tutors.length > 0 && summary.hours_left && !isParent && (
          <span className="pk-card__hold-note">
            {t('MYPACKAGES.NO_ROOM.ASK_SUPPORT')}
          </span>
        )}
      </div>

      <Dialog
        open={picking}
        onClose={() => setPicking(false)}
        maxWidth="sm"
        fullWidth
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
              {/* Asked already: say so, not a list with nothing to press */}
              {others && earlier && askedEarlier}
              {others && !earlier && (
                <>
                  <span className="pk-card__hold-note">
                    {t('MYPACKAGES.NO_ROOM.OR_MOVE')}
                  </span>
                  {isLoading && <CircularProgress size={18} />}
                  {data && tutors.length === 0 && (
                    <span className="pk-card__hold-note">
                      {t('MYPACKAGES.NO_ROOM.NONE_OTHER')}
                    </span>
                  )}
                  {tutors.length > 0 && (
                    <NoRoomTutors tutors={tutors} action={action} />
                  )}
                  {tutors.length > 0 && !isParent && (
                    <span className="pk-card__hold-note">
                      {t('MYPACKAGES.NO_ROOM.ASK_SUPPORT')}
                    </span>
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
              )}
            </div>
          }
        />
      </Dialog>
    </div>
  );
};

export default NoRoomNotice;
