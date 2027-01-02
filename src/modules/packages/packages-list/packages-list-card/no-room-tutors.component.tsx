import { FC, ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Avatar } from '@mui/material';
import { Star } from '@mui/icons-material';
import { weeklyPatternLabel } from '../../../../hooks/useScheduleChanges';
import type { NoRoomTutor } from '../../../../hooks/useNoRoom';
import { onClock } from '../../../../lib/clock';

interface Props {
  tutors: NoRoomTutor[];
  /** The button beside each tutor ("Move my hours to X"), if any */
  action?: (tutor: NoRoomTutor) => ReactNode;
}

/**
 * The tutors free at the student's usual times, best first (17 Dec 2026):
 * the list in the move panel, on the package card's no-room notice and in
 * the renew dialog, for hours left with a tutor who has no room for them.
 */
const NoRoomTutors: FC<Props> = ({ tutors, action }) => {
  const { t, i18n } = useTranslation();
  const numbers = `${i18n.language}-u-nu-latn`;
  const minutes = (count: number) =>
    t('MYSESSIONS.MAIN.CARD.MINUTES_COUNT', { count });

  const freeText = (pick: NoRoomTutor) => {
    if (pick.usual_times_free.length > 0)
      return t('MYPACKAGES.NO_ROOM.FREE_AT', {
        times: weeklyPatternLabel(pick.usual_times_free, numbers, minutes),
      });
    const near = pick.openings
      .filter((opening) => opening.next_start)
      .slice(0, 3)
      .map((opening) =>
        // Latin digits, like the rest of the page
        new Date(opening.next_start as string).toLocaleString(
          numbers,
          onClock({ weekday: 'short', hour: 'numeric', minute: '2-digit' }),
        ),
      );
    return near.length
      ? t('MYPACKAGES.NO_ROOM.FREE_NEAR', { times: near.join(' · ') })
      : t('MYPACKAGES.NO_ROOM.FREE_NEAR_SHORT');
  };

  return (
    <ul className="pk-card__no-room-list">
      {tutors.map((pick) => (
        <li key={pick.id} data-testid={`no-room-tutor-${pick.id}`}>
          <Avatar src={pick.avatar ?? undefined} sx={{ width: 36, height: 36 }}>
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
          {action?.(pick)}
        </li>
      ))}
    </ul>
  );
};

export default NoRoomTutors;
