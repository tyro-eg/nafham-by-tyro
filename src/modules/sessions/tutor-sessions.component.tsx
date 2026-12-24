import { FC, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Autocomplete, Button, TextField } from '@mui/material';
import {
  CalendarMonthRounded,
  FilterAltOffRounded,
  ViewAgendaRounded,
} from '@mui/icons-material';

import { useRtlClass } from '../../assets/utils/utils';
import type { SessionFilters } from '../../lib/queryKeys';
import { studentColors } from '../../lib/student-colors';
import { useMyStudents } from '../../hooks/useMyStudents';
import DateFilter from '../../component/date-filter/date-filter.component';
import {
  rangeMoments,
  readRange,
  type DateRange,
} from '../../component/date-filter/date-range';
import { useSessionCounts } from '../../hooks/useSessions';
import PeopleFilter from '../../component/people-filter/people-filter.component';
import { readPick, writePick } from '../../component/people-filter/people';
import { formatHours } from '../dashboard/dashboard.utils';
import { coursesTaught, readStatus } from './tutor-sessions.utils';

import SessionsList from './sessions-info/sessions-list/sessions-list.component';
import SessionsCalendarContainer from './sessions-info/sessions-calendar-container/sessions-calendar-container.component';
import StatusTabs from './status-tabs/status-tabs.component';
import { STATUS_ICONS } from './status-tabs/status-icons';

import './dashboard-shell.styles.scss';
import './index.styles.scss';
import './tutor-sessions.styles.scss';

/**
 * A tutor's sessions: a header per status with its count, filters by
 * student, parent, course and date, as a list by day or a calendar (which
 * has its own months, so no date filter). Everything picked is in the address, so a student's page and the dashboard can open
 * it ready filtered (/my_sessions?student=12&status=completed) and Back
 * returns to the same view.
 */
const TutorSessions: FC = () => {
  const { t } = useTranslation();
  const rtlClass = useRtlClass();
  const [params, setParams] = useSearchParams();
  const { people, packages, summary, isLoading } = useMyStudents();

  const status = readStatus(params.get('status'));
  const view = params.get('view') === 'calendar' ? 'calendar' : 'list';
  const pick = readPick(params);
  const courses = useMemo(() => coursesTaught(packages), [packages]);
  const course =
    courses.find((c) => String(c.id) === params.get('course')) ?? null;

  const set = (values: Record<string, string | undefined>) => {
    const next = new URLSearchParams(params);
    Object.entries(values).forEach(([key, value]) => {
      if (value) next.set(key, value);
      else next.delete(key);
    });
    setParams(next, { replace: true });
  };
  const { from, to } = readRange(params);
  const dates: DateRange =
    view === 'list' ? { from, to } : { from: undefined, to: undefined };

  const filters = useMemo<SessionFilters>(
    () => ({
      status,
      student_id: pick.studentId,
      family_id: pick.familyId,
      grade_subject_id: course?.id,
      ...rangeMoments({ from: dates.from, to: dates.to }),
    }),
    [status, pick.studentId, pick.familyId, course?.id, dates.from, dates.to],
  );
  const counts = useSessionCounts(filters).data;
  const filtered =
    !!pick.studentId ||
    !!pick.familyId ||
    !!course ||
    !!dates.from ||
    !!dates.to;
  const clear = () => {
    const next = writePick(params, {});
    ['course', 'from', 'to'].forEach((key) => next.delete(key));
    setParams(next, { replace: true });
  };

  const parentNames = useMemo(
    () =>
      new Map(
        people.flatMap((p) =>
          p.parentName ? [[p.id, p.parentName] as const] : [],
        ),
      ),
    [people],
  );

  const colors = useMemo(
    () => studentColors(people.map((p) => p.id)),
    [people],
  );

  const StatusIcon = STATUS_ICONS[status];
  const clearButton = filtered && (
    <Button
      size="small"
      className="ts-filters__clear"
      startIcon={<FilterAltOffRounded />}
      onClick={clear}
    >
      {t('PEOPLE_FILTER.CLEAR')}
    </Button>
  );
  const viewSwitch = (
    <div className="ss-view" role="group" aria-label={t('TUTOR_SESSIONS.VIEW')}>
      {(['list', 'calendar'] as const).map((key) => (
        <button
          key={key}
          type="button"
          aria-pressed={view === key}
          className={`ss-view__btn${view === key ? ' ss-view__btn--on' : ''}`}
          onClick={() => set({ view: key === 'calendar' ? key : undefined })}
        >
          {key === 'list' ? (
            <ViewAgendaRounded aria-hidden="true" />
          ) : (
            <CalendarMonthRounded aria-hidden="true" />
          )}{' '}
          {t(`MYSESSIONS.MAIN.${key.toUpperCase()}`)}
        </button>
      ))}
    </div>
  );

  return (
    <section className={`sessions ts dashboard-page ${rtlClass}`}>
      <header className="dashboard-header">
        <div className="container dashboard-header__inner">
          <div className="dashboard-header__text">
            <h1 className="dashboard-header__title">
              {t('NAVIGATION.SESSIONS')}
            </h1>
            <p className="dashboard-header__subtitle">
              {summary
                ? t('TUTOR_SESSIONS.SUBTITLE', {
                    month: formatHours(summary.totals.hours_this_month),
                    total: formatHours(summary.totals.hours_completed),
                  })
                : ' '}
            </p>
          </div>
        </div>
      </header>

      <div className="sessions__container container dashboard-page__body">
        <StatusTabs
          value={status}
          counts={counts}
          onChange={(key) =>
            set({ status: key === 'upcoming' ? undefined : key })
          }
        />

        <div className="ts-filters">
          <PeopleFilter
            people={people}
            value={pick}
            onChange={(next) =>
              setParams(writePick(params, next), { replace: true })
            }
          />
          <Autocomplete
            className="people-filter__field ts-filters__course"
            size="small"
            value={course}
            options={courses}
            onChange={(_, value) =>
              set({ course: value ? String(value.id) : undefined })
            }
            getOptionLabel={(option) => option.name}
            getOptionKey={(option) => option.id}
            isOptionEqualToValue={(a, b) => a.id === b.id}
            noOptionsText={t('MYSESSIONS.FILTERS.NO_COURSES_FOUND')}
            renderInput={(field) => (
              <TextField {...field} label={t('MYSESSIONS.FILTERS.COURSE')} />
            )}
          />
          {view === 'list' && (
            <DateFilter
              value={dates}
              onChange={(next) => set({ from: next.from, to: next.to })}
            />
          )}
          {clearButton}
        </div>

        <header className={`ts-head status-tone--${status}`}>
          <span className="ts-head__icon" aria-hidden="true">
            <StatusIcon />
          </span>
          <div>
            <h2>{t(`TUTOR_SESSIONS.HEAD.${status.toUpperCase()}.TITLE`)}</h2>
            <p>{t(`TUTOR_SESSIONS.HEAD.${status.toUpperCase()}.TEXT`)}</p>
          </div>
          {viewSwitch}
        </header>

        {view === 'list' ? (
          <SessionsList
            filters={filters}
            agenda
            parentNames={parentNames}
            empty={{
              title: t('TUTOR_SESSIONS.EMPTY.TITLE'),
              text: t(`TUTOR_SESSIONS.EMPTY.${filtered ? 'FILTERED' : 'TEXT'}`),
              action: clearButton,
            }}
          />
        ) : (
          <div className="ss-calendar">
            {/* Once the students are in, so no lesson changes colour */}
            {!isLoading && (
              <SessionsCalendarContainer
                filters={filters}
                enableWeekView
                ownLessons
                colorByStudent={colors}
              />
            )}
          </div>
        )}
      </div>
    </section>
  );
};

export default TutorSessions;
