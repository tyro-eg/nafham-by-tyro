import type { FC } from 'react';
import { useTranslation } from 'react-i18next';
import { Tooltip } from '@mui/material';

import { formatHours } from '../dashboard/dashboard.utils';
import OldRate from './old-rate.component';
import {
  lateCancelChip,
  rateProblem,
  sessionKindChip,
  type MySalaryLine,
} from './my-salary.utils';

interface SessionListProps {
  lines: MySalaryLine[];
  locale: string;
  egp: (value: number) => string;
}

const initialsOf = (name: string) =>
  name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase();

/** Every paid session of the month, newest first */
const SessionList: FC<SessionListProps> = ({ lines, locale, egp }) => {
  const { t } = useTranslation();
  const formatDate = (iso: string) =>
    new Date(iso).toLocaleDateString(locale, {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
    });
  const formatTime = (iso: string) =>
    new Date(iso).toLocaleTimeString(locale, {
      hour: 'numeric',
      minute: '2-digit',
    });

  return (
    <ul className="sal-lines">
      {lines.map((line) => {
        const name = line.student_name || '';
        // Paid although cancelled: the family cancelled late
        const lateCancel = lateCancelChip(line);
        // Free trial / student missed (or both)
        const kindChip = sessionKindChip(line);
        const problem = rateProblem(line);
        return (
          <li key={line.session_id} className="sal-line">
            <span className="sal-line__date">
              <strong>{formatDate(line.start_time)}</strong>
              <span>{formatTime(line.start_time)}</span>
            </span>
            <span className="sal-line__who">
              <span className="sal-line__initials" aria-hidden="true">
                {initialsOf(name)}
              </span>
              <span>
                <strong>{name}</strong>
                <span dir="auto">{line.course}</span>
                {kindChip && (
                  <span
                    className={`sal-chip sal-chip--missed${
                      line.status === 'missed' ? '' : ' sal-chip--trial'
                    }`}
                  >
                    {t(kindChip)}
                  </span>
                )}
                {lateCancel && (
                  <span className="sal-chip sal-chip--missed">
                    {lateCancel.hours === null
                      ? t(lateCancel.key)
                      : t(lateCancel.key, {
                          hours: formatHours(lateCancel.hours),
                        })}
                  </span>
                )}
              </span>
            </span>
            <span className="sal-line__calc">
              {line.on_old_rate && <OldRate />}
              <span>
                {t(
                  line.per_trial
                    ? 'MY_SALARY.TRIAL_CALC'
                    : 'MY_SALARY.LINE_CALC',
                  {
                    hours: formatHours(line.hours),
                    rate: problem || !line.rate ? '?' : egp(line.rate),
                  },
                )}
              </span>
            </span>
            <strong className="sal-line__amount">
              {problem ? (
                <Tooltip title={t(`MY_SALARY.${problem}`)}>
                  <span>–</span>
                </Tooltip>
              ) : (
                egp(line.amount)
              )}
            </strong>
          </li>
        );
      })}
    </ul>
  );
};

export default SessionList;
