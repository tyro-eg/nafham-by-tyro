import { FC } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useLocation } from 'react-router-dom';
import { Button } from '@mui/material';
import { EventBusyRounded } from '@mui/icons-material';

import { useAppSelector } from '../../redux/store';
import { selectCurrentUser } from '../../redux/user/user.selectors';
import { useNextWeek } from '../../hooks/useCalendar';
import '../staff-banner/staff-banner.styles.scss';

const dayMonth = (iso: string, locale: string) =>
  new Date(`${iso}T12:00:00`).toLocaleDateString(locale, {
    day: 'numeric',
    month: 'short',
  });

/**
 * Reminds a tutor, on every page, to open next week while it has no free
 * time: from Thursday, and once more on Saturday. Students' booked lessons
 * are already in the calendar; this is about free time for new bookings.
 */
const NextWeekBanner: FC = () => {
  const { t, i18n } = useTranslation();
  const currentUser = useAppSelector(selectCurrentUser);
  const { pathname } = useLocation();
  const isTutor = currentUser?.type === 'Tutor';
  const { data } = useNextWeek(isTutor);
  if (!isTutor || !data || data.opened || !data.reminder) return null;

  const from = dayMonth(data.starts_on, i18n.language);
  const to = dayMonth(data.ends_on, i18n.language);
  const last = data.reminder === 'last';

  return (
    <div className="staff-banner" role="status">
      <EventBusyRounded className="staff-banner__icon" aria-hidden="true" />
      <p className="staff-banner__text">
        <strong>
          {t(last ? 'NEXT_WEEK.LAST_TITLE' : 'NEXT_WEEK.TITLE', { from, to })}
        </strong>{' '}
        {t('NEXT_WEEK.TEXT')}
      </p>
      {pathname !== '/availability' && (
        <Button
          size="small"
          variant="outlined"
          color="inherit"
          component={Link}
          to="/availability"
          className="staff-banner__leave"
        >
          {t('NEXT_WEEK.OPEN')}
        </Button>
      )}
    </div>
  );
};

export default NextWeekBanner;
