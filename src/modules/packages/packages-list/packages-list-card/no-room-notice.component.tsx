import { FC, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Avatar, Button, CircularProgress } from '@mui/material';
import { EventBusyRounded, Star } from '@mui/icons-material';
import { format, parseISO } from 'date-fns';
import { arSA } from 'date-fns/locale/ar-SA';
import { enUS } from 'date-fns/locale/en-US';
import { useAppSelector } from '../../../../redux/store';
import { selectCurrentUser } from '../../../../redux/user/user.selectors';
import { weeklyPatternLabel } from '../../../../hooks/useScheduleChanges';
import {
  buyWithPath,
  useAskToMove,
  useNoRoom,
  type NoRoomSummary,
  type NoRoomTutor,
} from '../../../../hooks/useNoRoom';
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
 * the tutor has filled them all since. Lists the tutors free then, best
 * first: buy with one, or, with hours left, a parent asks Nafham to move
 * the hours to them.
 */
const NoRoomNotice: FC<Props> = ({ packageData, summary, renewal }) => {
  const { t, i18n } = useTranslation();
  const currentUser = useAppSelector(selectCurrentUser);
  const locale = LOCALES[i18n.language as 'ar' | 'en'] ?? enUS;
  const numbers = `${i18n.language}-u-nu-latn`;
  const { data, isLoading } = useNoRoom(packageData.id, true);
  const ask = useAskToMove();
  const [asked, setAsked] = useState<string | null>(null);
  // Asked before (this visit or an earlier one): say so, offer nothing again
  const earlier = !asked && summary.move_asked;

  const minutes = (count: number) =>
    t('MYSESSIONS.MAIN.CARD.MINUTES_COUNT', { count });
  const usualTimes = weeklyPatternLabel(summary.usual_times, numbers, minutes);
  const tutor = summary.tutor_name || t('MYPACKAGES.NO_ROOM.YOUR_TUTOR');
  const isParent = currentUser?.type === 'Parent';
  const studentId = packageData.student?.id;

  const freeText = (pick: NoRoomTutor) => {
    if (pick.usual_times_free.length > 0)
      return t('MYPACKAGES.NO_ROOM.FREE_AT', {
        times: weeklyPatternLabel(pick.usual_times_free, numbers, minutes),
      });
    const near = pick.openings
      .filter((opening) => opening.next_start)
      .slice(0, 3)
      .map((opening) =>
        format(parseISO(opening.next_start as string), 'EEE p', { locale }),
      );
    return near.length
      ? t('MYPACKAGES.NO_ROOM.FREE_NEAR', { times: near.join(' · ') })
      : t('MYPACKAGES.NO_ROOM.FREE_NEAR_SHORT');
  };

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
    const name = pick.first_name;
    if (summary.hours_left) {
      if (!isParent || earlier) return null;
      return (
        <Button
          size="small"
          variant="contained"
          disabled={ask.isPending || !!asked}
          onClick={() => askToMove(pick)}
        >
          {t('MYPACKAGES.NO_ROOM.MOVE', { name })}
        </Button>
      );
    }
    if (renewal !== 'renew' || !studentId || !summary.buy_course_id)
      return null;
    return (
      <Button
        size="small"
        variant="contained"
        component={Link}
        to={buyWithPath({
          studentId,
          courseId: summary.buy_course_id,
          tutorId: pick.id,
          examBoardId: packageData.grade_subject.exam_board?.id,
        })}
      >
        {t('MYPACKAGES.NO_ROOM.BUY', { name })}
      </Button>
    );
  };

  return (
    <div className="pk-card__no-room" role="status" data-testid="no-room">
      <EventBusyRounded fontSize="inherit" />
      <div className="pk-card__no-room-body">
        <strong>{t('MYPACKAGES.NO_ROOM.TITLE', { tutor })}</strong>
        <span className="pk-card__hold-note">
          {t(
            summary.reason === 'pause'
              ? 'MYPACKAGES.NO_ROOM.TEXT_PAUSE'
              : 'MYPACKAGES.NO_ROOM.TEXT_HOLD',
            { tutor, times: usualTimes },
          )}
        </span>

        {isLoading && <CircularProgress size={18} />}
        {data && data.tutors.length === 0 && (
          <span className="pk-card__hold-note">
            {t('MYPACKAGES.NO_ROOM.NONE')}
          </span>
        )}
        {data && data.tutors.length > 0 && (
          <ul className="pk-card__no-room-list">
            {data.tutors.map((pick) => (
              <li key={pick.id} data-testid={`no-room-tutor-${pick.id}`}>
                <Avatar
                  src={pick.avatar ?? undefined}
                  sx={{ width: 36, height: 36 }}
                >
                  {pick.first_name.charAt(0)}
                </Avatar>
                <span className="pk-card__no-room-who">
                  <b>
                    {pick.first_name} {pick.last_name}
                    {pick.recommended && (
                      <span className="pk-card__no-room-tag">
                        <Star fontSize="inherit" />
                        {t('MYPACKAGES.NO_ROOM.RECOMMENDED')}
                      </span>
                    )}
                  </b>
                  <span>{freeText(pick)}</span>
                </span>
                {action(pick)}
              </li>
            ))}
          </ul>
        )}

        {earlier && (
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
        )}
        {asked && (
          <span className="pk-card__no-room-sent">
            {t('MYPACKAGES.NO_ROOM.MOVE_SENT', { name: asked })}
          </span>
        )}
        {data &&
          data.tutors.length > 0 &&
          !summary.hours_left &&
          renewal === 'renew' &&
          !summary.buy_course_id && (
            <span className="pk-card__hold-note">
              {t('MYPACKAGES.NO_ROOM.NOT_SOLD')}
            </span>
          )}
        {ask.isError && (
          <span className="pk-card__no-room-error">
            {t('MYPACKAGES.NO_ROOM.MOVE_ERROR')}
          </span>
        )}
        {data && data.tutors.length > 0 && summary.hours_left && !isParent && (
          <span className="pk-card__hold-note">
            {t('MYPACKAGES.NO_ROOM.ASK_SUPPORT')}
          </span>
        )}
        {data &&
          data.tutors.length > 0 &&
          !summary.hours_left &&
          renewal === 'ask_parent' && (
            <span className="pk-card__hold-note">
              {t('PAYMENTS.RENEW.ASK_PARENT_SHORT')}
            </span>
          )}
      </div>
    </div>
  );
};

export default NoRoomNotice;
