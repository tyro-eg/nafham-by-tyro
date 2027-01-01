import type { FC } from 'react';
import { useTranslation } from 'react-i18next';

import type { NotificationFilter } from '../../hooks/useNotifications';
import { KINDS } from './kinds';
import { useNoticeWords } from './kind.component';

interface NotificationFiltersProps {
  /** How many there are in all, unread, and of each kind */
  total: number;
  unread: number;
  categories: Record<string, number>;
  picked: NotificationFilter;
  onPick: (filter: NotificationFilter) => void;
}

/** All, Unread, and each kind this person has any of */
const NotificationFilters: FC<NotificationFiltersProps> = ({
  total,
  unread,
  categories,
  picked,
  onPick,
}) => {
  const { t } = useTranslation();
  const { kindName } = useNoticeWords();
  const filters: [NotificationFilter, string][] = [
    ['all', t('NOTIFICATIONS.FILTER.ALL', { count: total })],
    ['unread', t('NOTIFICATIONS.FILTER.UNREAD', { count: unread })],
    ...KINDS.filter((kind) => categories[kind]).map(
      (kind): [NotificationFilter, string] => [kind, kindName(kind)],
    ),
  ];

  return (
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
          onClick={() => onPick(value)}
        >
          {label}
        </button>
      ))}
    </div>
  );
};

export default NotificationFilters;
