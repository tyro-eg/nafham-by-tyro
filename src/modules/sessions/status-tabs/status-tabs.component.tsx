import { FC } from 'react';
import { useTranslation } from 'react-i18next';

import type { SessionCounts } from '../../../hooks/useSessions';
import { TUTOR_STATUSES, type TutorStatus } from '../tutor-sessions.utils';
import { STATUS_ICONS } from './status-icons';

import './status-tabs.styles.scss';

interface StatusTabsProps {
  value: TutorStatus;
  counts?: SessionCounts;
  onChange: (status: TutorStatus) => void;
}

/** The headers of a tutor's sessions: each status in its colour, counted */
const StatusTabs: FC<StatusTabsProps> = ({ value, counts, onChange }) => {
  const { t } = useTranslation();
  return (
    <div
      className="status-tabs"
      role="tablist"
      aria-label={t('MYSESSIONS.FILTERS.SESSIONSTATE')}
    >
      {TUTOR_STATUSES.map((status) => {
        const Icon = STATUS_ICONS[status];
        return (
          <button
            key={status}
            type="button"
            role="tab"
            aria-selected={value === status}
            className={`status-tab status-tone--${status}${
              value === status ? ' is-on' : ''
            }`}
            onClick={() => onChange(status)}
          >
            <span className="status-tab__icon" aria-hidden="true">
              <Icon />
            </span>
            <span className="status-tab__count">{counts?.[status] ?? '–'}</span>
            <span className="status-tab__label">
              {t(`TUTOR_SESSIONS.STATUS.${status.toUpperCase()}`)}
            </span>
          </button>
        );
      })}
    </div>
  );
};

export default StatusTabs;
