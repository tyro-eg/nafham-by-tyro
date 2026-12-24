import { FC, useMemo } from 'react';
import { useTranslation } from 'react-i18next';

import type { SessionType } from '../../../../assets/types';
import SessionListCard from '../sessions-list/sessions-list-card/sessions-list-card.component';
import { agendaWeeks, relative } from './agenda';

import './sessions-agenda.styles.scss';

interface SessionsAgendaProps {
  sessions: SessionType[];
  /** Each student's parent, by the student's id */
  parentNames?: Map<number, string>;
}

/** A tutor's sessions as an agenda: weeks, a date tile per day, tidy rows */
const SessionsAgenda: FC<SessionsAgendaProps> = ({ sessions, parentNames }) => {
  const { t, i18n } = useTranslation();
  const locale = `${i18n.language}-u-nu-latn`;
  const weeks = useMemo(() => agendaWeeks(sessions, new Date()), [sessions]);
  const show = (date: Date, options: Intl.DateTimeFormatOptions) =>
    date.toLocaleDateString(locale, options);

  return (
    <div className="agenda">
      {weeks.map((week) => (
        <section key={week.offset} className="agenda__week">
          <h2 className="agenda__title">
            {relative(week.offset, 'week', locale)}
            <span className="agenda__range">
              {show(week.from, { day: 'numeric', month: 'short' })} –{' '}
              {show(week.to, { day: 'numeric', month: 'short' })}
            </span>
            <span className="agenda__count">
              {t('TUTOR_SESSIONS.COUNT', { count: week.count })}
            </span>
          </h2>
          {week.days.map((day) => (
            <div
              key={day.offset}
              className={`agenda__day${
                day.offset === 0 ? ' agenda__day--today' : ''
              }`}
            >
              <h3 className="agenda__date">
                <span className="agenda__tile">
                  <span>{show(day.date, { weekday: 'short' })}</span>
                  <strong>{show(day.date, { day: 'numeric' })}</strong>
                  <span>{show(day.date, { month: 'short' })}</span>
                </span>
                <span className="agenda__when">
                  {relative(day.offset, 'day', locale)}
                </span>
              </h3>
              <div className="agenda__rows">
                {day.sessions.map((session) => (
                  <SessionListCard
                    key={session.id}
                    session={session}
                    parentName={parentNames?.get(session.student?.id)}
                  />
                ))}
              </div>
            </div>
          ))}
        </section>
      ))}
    </div>
  );
};

/** The agenda's shape while it loads */
export const AgendaSkeleton: FC<{ label: string }> = ({ label }) => (
  <div className="agenda agenda--loading" role="status" aria-label={label}>
    {[0, 1, 2].map((row) => (
      <div key={row} className="agenda__day">
        <span className="agenda__tile" />
        <div className="agenda__rows" />
      </div>
    ))}
  </div>
);

export default SessionsAgenda;
