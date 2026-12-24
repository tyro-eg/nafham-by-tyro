import { FC, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useLocation } from 'react-router-dom';
import { Button, IconButton } from '@mui/material';
import { CloseRounded, EditCalendarRounded } from '@mui/icons-material';

import { useAppSelector } from '../../redux/store';
import { selectCurrentUser } from '../../redux/user/user.selectors';
import { useNextWeek } from '../../hooks/useCalendar';
import { hideReminder, isReminderHidden } from './hidden-reminder';

import './next-week-banner.styles.scss';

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
  const [, setHidden] = useState(0);
  if (!isTutor || !data || data.opened || !data.reminder) return null;

  const reminder = `${currentUser.id}:${data.starts_on}:${data.reminder}`;
  if (isReminderHidden(reminder)) return null;

  const last = data.reminder === 'last';
  const hide = () => {
    hideReminder(reminder);
    setHidden((count) => count + 1);
  };

  return (
    <aside
      className={`next-week${last ? ' next-week--last' : ''}`}
      aria-label={t('NEXT_WEEK.LABEL')}
    >
      <span className="next-week__icon" aria-hidden="true">
        <EditCalendarRounded />
      </span>
      <div className="next-week__text">
        <strong>{t(last ? 'NEXT_WEEK.LAST_TITLE' : 'NEXT_WEEK.TITLE')}</strong>
        <span>
          {t('NEXT_WEEK.TEXT', {
            from: dayMonth(data.starts_on, i18n.language),
            to: dayMonth(data.ends_on, i18n.language),
          })}
        </span>
      </div>
      {pathname !== '/availability' && (
        <Button
          size="small"
          variant="contained"
          component={Link}
          to="/availability"
          className="next-week__open"
        >
          {t('NEXT_WEEK.OPEN')}
        </Button>
      )}
      <IconButton
        size="small"
        className="next-week__hide"
        aria-label={t('NEXT_WEEK.HIDE')}
        title={t('NEXT_WEEK.HIDE')}
        onClick={hide}
      >
        <CloseRounded fontSize="small" />
      </IconButton>
    </aside>
  );
};

export default NextWeekBanner;
