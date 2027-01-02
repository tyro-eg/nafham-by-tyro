import { FC, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { IconButton, Popover } from '@mui/material';
import {
  CloseRounded,
  NotificationsActiveRounded,
  NotificationsNoneRounded,
} from '@mui/icons-material';

import { useAppSelector } from '../../redux/store';
import { selectCurrentUser } from '../../redux/user/user.selectors';
import {
  useUnreadNotifications,
  type AppNotification,
} from '../../hooks/useNotifications';
import { inStaffView } from '../../lib/staff-view';
import NavBadge from '../sidebar-layout/nav-badge.component';
import NotificationList from './notification-list.component';
import SoundsAndPopUps from './sounds-and-pop-ups.component';
import { useOpenNotification } from './use-open-notification';

import './notification-bell.styles.scss';

const MINUTE = 60 * 1000;

/**
 * The bell: how many notifications are unread, and on a press the list of
 * them, made like Nafham System's (1 Jan 2027). It also rings and pops up: see
 * NotificationAlerts.
 */
const NotificationBell: FC<{ className?: string }> = ({ className }) => {
  const { t, i18n } = useTranslation();
  const isTutor = useAppSelector(selectCurrentUser)?.type === 'Tutor';
  const openNotification = useOpenNotification();
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  // NotificationAlerts asks more often, but is not there for our team
  const counts = useUnreadNotifications({
    every: inStaffView() ? MINUTE : undefined,
  }).data;

  const unread = counts?.unread ?? 0;
  const start = i18n.language === 'ar' ? 'right' : 'left';
  const close = () => setAnchor(null);
  const open = (notification: AppNotification) => {
    close();
    openNotification(notification);
  };

  return (
    <>
      <IconButton
        className={`notification-bell${className ? ` ${className}` : ''}`}
        aria-label={
          unread > 0
            ? t('NOTIFICATIONS.OPEN_UNREAD', { count: unread })
            : t('NOTIFICATIONS.OPEN')
        }
        aria-haspopup="dialog"
        aria-expanded={!!anchor}
        onClick={(e) => setAnchor(e.currentTarget)}
      >
        {unread > 0 ? (
          // Another key shakes it again when something new comes
          <NotificationsActiveRounded
            key={counts?.newest_id}
            className="notification-bell__ringing"
          />
        ) : (
          <NotificationsNoneRounded />
        )}
        <NavBadge className="notification-bell__count" count={unread} />
      </IconButton>

      <Popover
        open={!!anchor}
        anchorEl={anchor}
        onClose={close}
        anchorOrigin={{ vertical: 'bottom', horizontal: start }}
        transformOrigin={{ vertical: 'top', horizontal: start }}
        slotProps={{
          paper: {
            className: 'notification-panel',
            role: 'dialog',
            'aria-label': t('NOTIFICATIONS.TITLE'),
          },
        }}
      >
        <NotificationList
          title={
            <h2 className="notification-panel__title">
              {t('NOTIFICATIONS.TITLE')}
            </h2>
          }
          end={
            <IconButton
              size="small"
              className="notification-panel__close"
              onClick={close}
              aria-label={t('NOTIFICATIONS.CLOSE')}
            >
              <CloseRounded />
            </IconButton>
          }
          onOpen={open}
        />
        {!inStaffView() && <SoundsAndPopUps isTutor={isTutor} />}
        <Link
          to="/notifications"
          className="notification-panel__all"
          onClick={close}
        >
          {t('NOTIFICATIONS.SEE_ALL')}
        </Link>
      </Popover>
    </>
  );
};

export default NotificationBell;
