import { FC } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useLocation } from 'react-router-dom';
import { Button } from '@mui/material';
import { EditCalendarRounded } from '@mui/icons-material';

import { useAppSelector } from '../../redux/store';
import { selectCurrentUser } from '../../redux/user/user.selectors';
import { useNextWeek } from '../../hooks/useCalendar';
import TopNotice from '../top-notice/top-notice.component';

const dayMonth = (iso: string, locale: string) =>
  new Date(`${iso}T12:00:00`).toLocaleDateString(locale, {
    day: 'numeric',
    month: 'short',
  });

/**
 * Reminds a tutor, on every page, to open next week while it has no free
 * time: from Thursday, and once more on Saturday. Students' booked lessons
 * are already in the calendar; this is about free time for new bookings.
 * The tutor can hide it; Saturday's last reminder still shows once.
 */
const NextWeekBanner: FC = () => {
  const { t, i18n } = useTranslation();
  const currentUser = useAppSelector(selectCurrentUser);
  const { pathname } = useLocation();
  const isTutor = currentUser?.type === 'Tutor';
  const { data } = useNextWeek(isTutor);
  if (!isTutor || !data || data.opened || !data.reminder) return null;

  const last = data.reminder === 'last';
  return (
    <TopNotice
      kind="week"
      id={`${currentUser.id}:${data.starts_on}:${data.reminder}`}
      tone={last ? 'red' : 'amber'}
      icon={<EditCalendarRounded />}
      label={t('NEXT_WEEK.LABEL')}
      title={t(last ? 'NEXT_WEEK.LAST_TITLE' : 'NEXT_WEEK.TITLE')}
      action={
        pathname !== '/availability' && (
          <Button
            size="small"
            variant="contained"
            component={Link}
            to="/availability"
            className="top-notice__action"
          >
            {t('NEXT_WEEK.OPEN')}
          </Button>
        )
      }
    >
      {t('NEXT_WEEK.TEXT', {
        from: dayMonth(data.starts_on, i18n.language),
        to: dayMonth(data.ends_on, i18n.language),
      })}
    </TopNotice>
  );
};

export default NextWeekBanner;
