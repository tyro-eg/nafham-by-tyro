import { FC, ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Avatar } from '@mui/material';
import { Star } from '@mui/icons-material';
import { format, parseISO } from 'date-fns';
import { arSA } from 'date-fns/locale/ar-SA';
import { enUS } from 'date-fns/locale/en-US';
import { weeklyPatternLabel } from '../../../../hooks/useScheduleChanges';
import type { NoRoomTutor } from '../../../../hooks/useNoRoom';

const LOCALES = { ar: arSA, en: enUS };

interface Props {
  tutors: NoRoomTutor[];
  /** The button beside each tutor (buy with them, move the hours), if any */
  action?: (tutor: NoRoomTutor) => ReactNode;
}

/**
 * The tutors free at the student's usual times, best first (17 Dec 2026):
 * on the package card's no-room notice and in the renew dialog when the
 * family would rather leave a tutor who has no room for them.
 */
const NoRoomTutors: FC<Props> = ({ tutors, action }) => {
  const { t, i18n } = useTranslation();
  const locale = LOCALES[i18n.language as 'ar' | 'en'] ?? enUS;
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
        format(parseISO(opening.next_start as string), 'EEE p', { locale }),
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
