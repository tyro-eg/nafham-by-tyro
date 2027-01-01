import type { FC } from 'react';
import { useTranslation } from 'react-i18next';
import { IconButton, Tooltip } from '@mui/material';
import { CheckRounded } from '@mui/icons-material';

import type { AppNotification } from '../../hooks/useNotifications';
import { iconOf } from './kinds';
import { timeAgo } from './time-ago';

export const KindIcon: FC<{ category: string }> = ({ category }) => {
  const Icon = iconOf(category);
  return (
    <span className={`notice-icon notice-icon--${category}`} aria-hidden="true">
      <Icon />
    </span>
  );
};

/** A kind's name; a kind this page doesn't know yet is a "Notice" */
export const useKindName = () => {
  const { t } = useTranslation();
  return (category: string) =>
    t(`NOTIFICATIONS.KIND.${category}`, {
      defaultValue: t('NOTIFICATIONS.KIND.other'),
    });
};

interface NotificationRowProps {
  notification: AppNotification;
  now: Date;
  onOpen: (notification: AppNotification) => void;
  onRead: (notification: AppNotification) => void;
}

/** One notification: press it to open what it is about; the tick marks it read */
const NotificationRow: FC<NotificationRowProps> = ({
  notification,
  now,
  onOpen,
  onRead,
}) => {
  const { t, i18n } = useTranslation();
  const kindName = useKindName();
  const lang = i18n.language === 'ar' ? 'ar' : 'en';
  const unread = !notification.read_at;
  const title = notification.title[lang];

  return (
    <li
      className={`notice-row notice-row--${notification.category}${
        unread ? ' notice-row--unread' : ''
      }`}
    >
      <button
        type="button"
        className="notice-row__open"
        onClick={() => onOpen(notification)}
      >
        <KindIcon category={notification.category} />
        <span className="notice-row__text">
          <span className="notice-row__title">
            {title}
            {unread && (
              <span className="visually-hidden">
                {` (${t('NOTIFICATIONS.UNREAD')})`}
              </span>
            )}
          </span>
          <span className="notice-row__body">{notification.body[lang]}</span>
          <span className="notice-row__foot">
            <span className="notice-row__kind">
              {kindName(notification.category)}
            </span>
            {' · '}
            <time dateTime={notification.created_at}>
              {timeAgo(notification.created_at, lang, now)}
            </time>
          </span>
        </span>
      </button>
      {unread && (
        <Tooltip title={t('NOTIFICATIONS.READ_ONE')}>
          <IconButton
            size="small"
            className="notice-row__tick"
            aria-label={t('NOTIFICATIONS.READ_THIS', { title })}
            onClick={() => onRead(notification)}
          >
            <CheckRounded />
          </IconButton>
        </Tooltip>
      )}
    </li>
  );
};

export default NotificationRow;
