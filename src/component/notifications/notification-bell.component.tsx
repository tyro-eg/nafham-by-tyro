import { FC, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useQueryClient } from '@tanstack/react-query';
import { Button, IconButton, Popover, Skeleton } from '@mui/material';
import {
  CloseRounded,
  DateRangeRounded,
  EventBusyRounded,
  EventRepeatRounded,
  NotificationsNoneRounded,
  PauseCircleOutlineRounded,
  SchoolRounded,
  type SvgIconComponent,
} from '@mui/icons-material';

import { useAppSelector } from '../../redux/store';
import { selectCurrentUser } from '../../redux/user/user.selectors';
import { useActiveChild } from '../../hooks/useFamily';
import {
  useNotifications,
  useReadNotifications,
  useUnreadNotifications,
  type AppNotification,
  type NotificationCategory,
} from '../../hooks/useNotifications';
import { ALL_CHILDREN } from '../../lib/family-child';
import NavBadge from '../sidebar-layout/nav-badge.component';
import { timeAgo } from './time-ago';

import './notification-bell.styles.scss';

const ICONS: Record<NotificationCategory, SvgIconComponent> = {
  cancellation: EventBusyRounded,
  move: EventRepeatRounded,
  weekly_times: DateRangeRounded,
  trial: SchoolRounded,
  pause: PauseCircleOutlineRounded,
};

interface NotificationBellProps {
  className?: string;
  /** Called when a notification is opened, to close the phone drawer */
  onOpen?: () => void;
}

/**
 * The bell: how many notifications are unread, and on a press the list of
 * them (lessons cancelled and moved, weekly times, free trials, pauses).
 * Pressing one marks it read and opens the page where it is dealt with; for
 * a parent on another child, that page shows the child it is about.
 */
const NotificationBell: FC<NotificationBellProps> = ({ className, onOpen }) => {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const isParent = useAppSelector(selectCurrentUser)?.type === 'Parent';
  const { childId, choose } = useActiveChild(undefined);
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);

  const unread = useUnreadNotifications().data ?? 0;
  const list = useNotifications(!!anchor);
  const read = useReadNotifications();
  const notifications = list.data?.pages.flat() ?? [];

  const lang = i18n.language === 'ar' ? 'ar' : 'en';
  const start = lang === 'ar' ? 'right' : 'left';
  const close = () => setAnchor(null);

  const open = (notification: AppNotification) => {
    if (!notification.read_at) read.mutate({ id: notification.id });
    close();
    onOpen?.();
    const child = notification.student_id;
    if (isParent && child && childId !== ALL_CHILDREN) choose(child);
    // What it tells of has changed since the page's data was read
    queryClient.invalidateQueries();
    navigate(notification.path);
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
        <NotificationsNoneRounded />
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
        <header className="notification-panel__header">
          <h2 className="notification-panel__title">
            {t('NOTIFICATIONS.TITLE')}
          </h2>
          {unread > 0 && notifications.length > 0 && (
            <Button
              size="small"
              className="notification-panel__read-all"
              disabled={read.isPending}
              onClick={() => read.mutate({ upTo: notifications[0].id })}
            >
              {t('NOTIFICATIONS.READ_ALL')}
            </Button>
          )}
          <IconButton
            className="notification-panel__close"
            onClick={close}
            aria-label={t('NOTIFICATIONS.CLOSE')}
          >
            <CloseRounded />
          </IconButton>
        </header>

        {list.isLoading && (
          <div className="notification-panel__loading">
            {[0, 1, 2].map((row) => (
              <Skeleton key={row} variant="rounded" height={64} />
            ))}
          </div>
        )}

        {list.isError && notifications.length === 0 && (
          <div className="notification-panel__empty" role="alert">
            <p>{t('NOTIFICATIONS.FAILED')}</p>
            <Button onClick={() => list.refetch()}>
              {t('NOTIFICATIONS.RETRY')}
            </Button>
          </div>
        )}

        {list.isSuccess && notifications.length === 0 && (
          <div className="notification-panel__empty">
            <NotificationsNoneRounded aria-hidden="true" />
            <strong>{t('NOTIFICATIONS.EMPTY')}</strong>
            <p>{t('NOTIFICATIONS.EMPTY_HINT')}</p>
          </div>
        )}

        {notifications.length > 0 && (
          <ul className="notification-panel__list">
            {notifications.map((notification) => {
              const Icon = ICONS[notification.category] ?? EventRepeatRounded;
              return (
                <li key={notification.id}>
                  <button
                    type="button"
                    className={`notification-panel__item${
                      notification.read_at
                        ? ''
                        : ' notification-panel__item--unread'
                    }`}
                    onClick={() => open(notification)}
                  >
                    <span
                      className={`notification-panel__icon notification-panel__icon--${notification.category}`}
                      aria-hidden="true"
                    >
                      <Icon />
                    </span>
                    <span className="notification-panel__text">
                      <span className="notification-panel__name">
                        {notification.title[lang]}
                      </span>
                      <span className="notification-panel__body">
                        {notification.body[lang]}
                      </span>
                      <time
                        className="notification-panel__time"
                        dateTime={notification.created_at}
                      >
                        {timeAgo(notification.created_at, lang)}
                      </time>
                    </span>
                    {!notification.read_at && (
                      <span
                        className="notification-panel__dot"
                        role="img"
                        aria-label={t('NOTIFICATIONS.UNREAD')}
                      />
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
        )}

        {list.hasNextPage && (
          <Button
            fullWidth
            className="notification-panel__more"
            disabled={list.isFetchingNextPage}
            onClick={() => list.fetchNextPage()}
          >
            {t('NOTIFICATIONS.MORE')}
          </Button>
        )}
      </Popover>
    </>
  );
};

export default NotificationBell;
