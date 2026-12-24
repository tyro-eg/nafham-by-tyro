import { FC, ReactNode, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { IconButton } from '@mui/material';
import { CloseRounded } from '@mui/icons-material';

import { hideNotice, isNoticeHidden, type NoticeKind } from './hidden-notice';

import './top-notice.styles.scss';

interface TopNoticeProps {
  kind: NoticeKind;
  /** What hiding it hides: a new id shows again */
  id: string;
  tone: 'amber' | 'red' | 'green';
  icon: ReactNode;
  label: string;
  title: ReactNode;
  /** The line under the title */
  children: ReactNode;
  /** A button with the class "top-notice__action" */
  action?: ReactNode;
}

/** A slim card at the top of every page, above the page itself */
const TopNotice: FC<TopNoticeProps> = ({
  kind,
  id,
  tone,
  icon,
  label,
  title,
  children,
  action,
}) => {
  const { t } = useTranslation();
  const [, setHidden] = useState(0);
  if (isNoticeHidden(kind, id)) return null;

  return (
    <aside className={`top-notice top-notice--${tone}`} aria-label={label}>
      <span className="top-notice__icon" aria-hidden="true">
        {icon}
      </span>
      <div className="top-notice__text">
        <strong>{title}</strong>
        <div>{children}</div>
      </div>
      {action}
      <IconButton
        size="small"
        className="top-notice__hide"
        aria-label={t('TOP_NOTICE.HIDE')}
        title={t('TOP_NOTICE.HIDE')}
        onClick={() => {
          hideNotice(kind, id);
          setHidden((count) => count + 1);
        }}
      >
        <CloseRounded fontSize="small" />
      </IconButton>
    </aside>
  );
};

export default TopNotice;
