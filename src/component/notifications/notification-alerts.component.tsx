import { FC, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import {
  unreadAfter,
  useUnreadNotifications,
  type AppNotification,
} from '../../hooks/useNotifications';
import { checkEvery } from './checking';
import { useNoticeWords } from './kind.component';
import NoticeCard from './notice-card.component';
import { popUp } from './pop-ups';
import { allowSoundsOnFirstTouch, ring } from './sounds';
import { useOpenNotification } from './use-open-notification';
import { byVoice } from './voices';
import { watchForNews } from './watch';

/** At most this many pop-ups at once; one more says how many are left */
const POP_UPS = 3;

/**
 * For a tutor, once on the page: what came since the last look rings once,
 * shows a card in the corner, and pops up on the computer when the site is
 * not in front.
 */
const NotificationAlerts: FC = () => {
  const { t } = useTranslation();
  const { lang } = useNoticeWords();
  const open = useOpenNotification();
  const { data: counts, dataUpdatedAt } = useUnreadNotifications({
    every: checkEvery,
    behind: true,
  });
  const [news, setNews] = useState<AppNotification[]>([]);

  useEffect(allowSoundsOnFirstTouch, []);

  // Always with the page's latest language and links; nothing once it is closed
  const tell = useRef<(items: AppNotification[]) => void>();
  tell.current = (items) => {
    ring(items);
    items.slice(0, POP_UPS).forEach((item) => {
      popUp(item.title[lang], item.body[lang], String(item.id), () =>
        open(item),
      );
    });
    const left = items.length - POP_UPS;
    if (left > 0)
      popUp(
        t('NOTIFICATIONS.NEW.MORE_TITLE', { count: left }),
        t('NOTIFICATIONS.NEW.MORE_BODY'),
        `more-${items[0].id}`,
      );
    // With what the card still shows, so nothing takes the place of a lesson that is on
    if (!document.hidden) setNews((shown) => byVoice([...items, ...shown]));
  };
  useEffect(
    () => () => {
      tell.current = undefined;
    },
    [],
  );

  const [check] = useState(() =>
    watchForNews(unreadAfter, (items) => tell.current?.(byVoice(items))),
  );
  // At every check, not only when the number changed: one that failed is asked again
  useEffect(() => {
    if (counts) void check(counts.newest_id ?? 0);
  }, [check, counts, dataUpdatedAt]);

  const close = () => setNews([]);
  return (
    <NoticeCard
      news={news}
      onClose={close}
      onOpen={(item) => {
        close();
        open(item);
      }}
    />
  );
};

export default NotificationAlerts;
