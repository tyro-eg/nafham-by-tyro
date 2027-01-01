import type { FC } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, IconButton, Snackbar } from '@mui/material';
import { CloseRounded } from '@mui/icons-material';

import type { AppNotification } from '../../hooks/useNotifications';
import { KindIcon, useNoticeWords } from './kind.component';

import './notice-card.styles.scss';

interface NoticeCardProps {
  /** The one it shows, then those it only counts */
  news: AppNotification[];
  onOpen: (notification: AppNotification) => void;
  onClose: () => void;
}

/** The card in the corner for what just came; it goes by itself after a while */
const NoticeCard: FC<NoticeCardProps> = ({ news, onOpen, onClose }) => {
  const { t } = useTranslation();
  const { lang, kindName } = useNoticeWords();
  const [item, ...rest] = news;
  if (!item) return null;

  return (
    <Snackbar
      open
      key={item.id}
      className="notice-card-place"
      autoHideDuration={10_000}
      onClose={(_, reason) => reason !== 'clickaway' && onClose()}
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
          <Button size="small" variant="contained" onClick={() => onOpen(item)}>
            {t('NOTIFICATIONS.NEW.OPEN')}
          </Button>
        </div>
        <IconButton
          size="small"
          onClick={onClose}
          aria-label={t('NOTIFICATIONS.CLOSE')}
        >
          <CloseRounded />
        </IconButton>
      </div>
    </Snackbar>
  );
};

export default NoticeCard;
