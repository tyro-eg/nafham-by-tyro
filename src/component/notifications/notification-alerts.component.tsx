import { FC, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, IconButton, Snackbar } from '@mui/material';
import { CloseRounded } from '@mui/icons-material';
import { useQueryClient } from '@tanstack/react-query';

import {
  notificationsSince,
  useUnreadNotifications,
  type AppNotification,
} from '../../hooks/useNotifications';
import { queryKeys } from '../../lib/queryKeys';
import { checkEvery } from './checking';
import { KindIcon, useKindName } from './notification-row.component';
import { popUp } from './pop-ups';
import { allowSoundsOnFirstTouch, ring } from './sounds';
import { useOpenNotification } from './use-open-notification';
import { byVoice } from './voices';

import './notification-alerts.styles.scss';

/** At most this many pop-ups at once; one more says how many are left */
const POP_UPS = 3;

/**
 * For a tutor, once on the page: what came since the last look rings once,
 * shows a card in the corner, and pops up on the computer when the site is
 * not in front. What was waiting when the page opened only counts on the bell.
 */
const NotificationAlerts: FC = () => {
  const { t, i18n } = useTranslation();
  const kindName = useKindName();
  const queryClient = useQueryClient();
  const open = useOpenNotification();
  const counts = useUnreadNotifications({
    every: checkEvery,
    behind: true,
  }).data;
  const known = useRef<number>();
  const [news, setNews] = useState<AppNotification[]>([]);
  const lang = i18n.language === 'ar' ? 'ar' : 'en';

  useEffect(allowSoundsOnFirstTouch, []);

  // What to do with what came, always with the page's latest language and links
  const tell = useRef<(items: AppNotification[]) => void>(() => undefined);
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
    if (!document.hidden) setNews(items);
  };

  const newest = counts && (counts.newest_id ?? 0);
  useEffect(() => {
    if (newest === undefined) return;
    const since = known.current;
    known.current = Math.max(newest, since ?? 0);
    if (since === undefined || newest <= since) return;
    queryClient.invalidateQueries({
      queryKey: queryKeys.notifications.lists(),
    });
    notificationsSince(since)
      .then((items) => items.length > 0 && tell.current(byVoice(items)))
      // Tried again with the next check
      .catch(() => {
        known.current = since;
      });
  }, [newest, queryClient]);

  const [item, ...rest] = news;
  if (!item) return null;
  const close = () => setNews([]);

  return (
    <Snackbar
      open
      key={item.id}
      className="notice-card-place"
      autoHideDuration={10_000}
      onClose={(_, reason) => reason !== 'clickaway' && close()}
      anchorOrigin={{
        vertical: 'top',
        horizontal: lang === 'ar' ? 'left' : 'right',
      }}
    >
      <div
        className={`notice-card notice-card--${item.category}`}
        role={item.category === 'urgent' ? 'alert' : 'status'}
      >
        <KindIcon category={item.category} />
        <div className="notice-card__text">
          <span className="notice-card__kind">
            {kindName(item.category)}
            {rest.length > 0 &&
              ` · ${t('NOTIFICATIONS.NEW.AND_MORE', { count: rest.length })}`}
          </span>
          <strong>{item.title[lang]}</strong>
          <p>{item.body[lang]}</p>
          <Button
            size="small"
            variant="contained"
            onClick={() => {
              close();
              open(item);
            }}
          >
            {t('NOTIFICATIONS.NEW.OPEN')}
          </Button>
        </div>
        <IconButton
          size="small"
          onClick={close}
          aria-label={t('NOTIFICATIONS.CLOSE')}
        >
          <CloseRounded />
        </IconButton>
      </div>
    </Snackbar>
  );
};

export default NotificationAlerts;
