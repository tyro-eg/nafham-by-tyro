import { FC, Fragment, ReactNode, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, Skeleton } from '@mui/material';
import { DoneAllRounded, NotificationsNoneRounded } from '@mui/icons-material';

import {
  useNotifications,
  useReadNotifications,
  useUnreadNotifications,
  type AppNotification,
  type NotificationFilter,
} from '../../hooks/useNotifications';
import { headingOf } from './headings';
import { KINDS } from './kinds';
import NotificationRow, { useKindName } from './notification-row.component';

import './notification-list.styles.scss';

/** The time now, every half a minute: "5 minutes ago" moves on while the list is open */
const useNow = () => {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 30_000);
    return () => clearInterval(timer);
  }, []);
  return now;
};

interface NotificationListProps {
  /** Above the filters, beside "Mark all as read" */
  title: ReactNode;
  /** After it */
  end?: ReactNode;
  onOpen: (notification: AppNotification) => void;
}

/** The notifications with their filters, the same in the bell and on its page */
const NotificationList: FC<NotificationListProps> = ({
  title,
  end,
  onOpen,
}) => {
  const { t } = useTranslation();
  const kindName = useKindName();
  const now = useNow();
  const [picked, setPicked] = useState<NotificationFilter>('all');
  const counts = useUnreadNotifications().data;
  const list = useNotifications(picked);
  const read = useReadNotifications();

  const unread = counts?.unread ?? 0;
  const items = list.data?.pages.flatMap((page) => page.items) ?? [];
  // While a filter loads, the filters stay as they were
  const [categories, setCategories] = useState<Record<string, number>>({});
  const latest = list.data?.pages[0]?.categories;
  useEffect(() => {
    if (latest) setCategories(latest);
  }, [latest]);

  const total = Object.values(categories).reduce((sum, n) => sum + n, 0);
  const filters: [NotificationFilter, string][] = [
    ['all', t('NOTIFICATIONS.FILTER.ALL', { count: total })],
    ['unread', t('NOTIFICATIONS.FILTER.UNREAD', { count: unread })],
    ...KINDS.filter((kind) => categories[kind]).map(
      (kind): [NotificationFilter, string] => [kind, kindName(kind)],
    ),
  ];
  const whole = picked === 'all' || picked === 'unread';
  const canRead = items.some((item) => !item.read_at);

  return (
    <>
      <header className="notice-list__header">
        {title}
        {canRead && (
          <Button
            size="small"
            className="notice-list__read-all"
            startIcon={<DoneAllRounded />}
            disabled={read.isPending}
            onClick={() =>
              read.mutate({
                upTo: Math.max(...items.map((item) => item.id)),
                filter: picked,
              })
            }
          >
            {whole
              ? t('NOTIFICATIONS.READ_ALL')
              : t('NOTIFICATIONS.READ_THESE')}
          </Button>
        )}
        {end}
      </header>

      {total > 0 && (
        <div
          className="notice-list__filters"
          role="group"
          aria-label={t('NOTIFICATIONS.FILTER.LABEL')}
        >
          {filters.map(([value, label]) => (
            <button
              key={value}
              type="button"
              className="notice-list__filter"
              aria-pressed={picked === value}
              onClick={() => setPicked(value)}
            >
              {label}
            </button>
          ))}
        </div>
      )}

      <div className="notice-list__scroll">
        {list.isLoading && (
          <div className="notice-list__loading">
            {[0, 1, 2].map((row) => (
              <Skeleton key={row} variant="rounded" height={64} />
            ))}
          </div>
        )}

        {list.isError && items.length === 0 && (
          <div className="notice-list__empty" role="alert">
            <p>{t('NOTIFICATIONS.FAILED')}</p>
            <Button onClick={() => list.refetch()}>
              {t('NOTIFICATIONS.RETRY')}
            </Button>
          </div>
        )}

        {list.isSuccess && items.length === 0 && (
          <div className="notice-list__empty">
            <NotificationsNoneRounded aria-hidden="true" />
            <strong>
              {picked === 'unread' && total > 0
                ? t('NOTIFICATIONS.ALL_READ')
                : t('NOTIFICATIONS.EMPTY')}
            </strong>
            {total === 0 && <p>{t('NOTIFICATIONS.EMPTY_HINT')}</p>}
          </div>
        )}

        {items.length > 0 && (
          <ul className="notice-list__items">
            {items.map((item, index) => {
              const heading = headingOf(item, now);
              const first =
                index === 0 || heading !== headingOf(items[index - 1], now);
              return (
                <Fragment key={item.id}>
                  {first && (
                    <li className="notice-list__heading">
                      {t(`NOTIFICATIONS.HEADING.${heading}`)}
                    </li>
                  )}
                  <NotificationRow
                    notification={item}
                    now={now}
                    onOpen={onOpen}
                    onRead={({ id }) => read.mutate({ id })}
                  />
                </Fragment>
              );
            })}
          </ul>
        )}

        {list.hasNextPage && (
          <Button
            fullWidth
            className="notice-list__more"
            disabled={list.isFetchingNextPage}
            onClick={() => list.fetchNextPage()}
          >
            {t('NOTIFICATIONS.MORE')}
          </Button>
        )}
      </div>
    </>
  );
};

export default NotificationList;
