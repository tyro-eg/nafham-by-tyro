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
import { useMyStudents } from '../../hooks/useMyStudents';
import PeopleFilter from '../../component/people-filter/people-filter.component';
import { readPick, writePick } from '../../component/people-filter/people';
import { formatHours } from '../dashboard/dashboard.utils';
import {
  coursesTaught,
  readStatus,
  TUTOR_STATUSES,
} from './tutor-sessions.utils';

import SessionsList from './sessions-info/sessions-list/sessions-list.component';
import SessionsCalendarContainer from './sessions-info/sessions-calendar-container/sessions-calendar-container.component';
import NextUp from './next-up/next-up.component';

import './dashboard-shell.styles.scss';
import './index.styles.scss';
import './tutor-sessions.styles.scss';

/**
 * A tutor's sessions: tabs from what is coming to what is done, filters by
 * student, parent and course, as a list by day or a calendar. Everything
 * picked is in the address, so a student's page and the dashboard can open
 * it ready filtered (/my_sessions?student=12&status=completed) and Back
 * returns to the same view.
 */
const TutorSessions: FC = () => {
  const { t } = useTranslation();
  const rtlClass = useRtlClass();
  const [params, setParams] = useSearchParams();
  const { people, packages, summary } = useMyStudents();

  const status = readStatus(params.get('status'));
  const view = params.get('view') === 'calendar' ? 'calendar' : 'list';
  const pick = readPick(params);
  const courses = useMemo(() => coursesTaught(packages), [packages]);
  const course =
    courses.find((c) => String(c.id) === params.get('course')) ?? null;

  const set = (key: string, value?: string) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    setParams(next, { replace: true });
  };

  const filters = useMemo<SessionFilters>(
    () => ({
      status,
      student_id: pick.studentId,
      family_id: pick.familyId,
      grade_subject_id: course?.id,
    }),
    [status, pick.studentId, pick.familyId, course?.id],
  );
  const filtered = !!pick.studentId || !!pick.familyId || !!course;
  const clear = () => {
    const next = writePick(params, {});
    next.delete('course');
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

  // The totals are everyone's, so they hide while the list is narrowed
  const totals = filtered ? undefined : summary?.totals;
  const countOf = (key: (typeof TUTOR_STATUSES)[number]) =>
    key === 'completed' || key === 'missed' || key === 'cancelled'
      ? totals?.[key]
      : undefined;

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
          <div
            className="ss-view"
            role="group"
            aria-label={t('TUTOR_SESSIONS.VIEW')}
          >
            {(['list', 'calendar'] as const).map((key) => (
              <button
                key={key}
                type="button"
                aria-pressed={view === key}
                className={`ss-view__btn${view === key ? ' ss-view__btn--on' : ''}`}
                onClick={() =>
                  set('view', key === 'calendar' ? key : undefined)
                }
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
        </div>
      </header>

      <div className="sessions__container container dashboard-page__body">
        <div className="ts-bar">
          <div
            className="ts-tabs"
            role="radiogroup"
            aria-label={t('MYSESSIONS.FILTERS.SESSIONSTATE')}
          >
            {TUTOR_STATUSES.map((key) => {
              const count = countOf(key);
              return (
                <button
                  key={key}
                  type="button"
                  role="radio"
                  aria-checked={status === key}
                  className={`ts-tab${status === key ? ' ts-tab--on' : ''}`}
                  onClick={() =>
                    set('status', key === 'upcoming' ? undefined : key)
                  }
                >
                  {t(`TUTOR_SESSIONS.STATUS.${key.toUpperCase()}`)}
                  {!!count && <span className="ts-tab__count">{count}</span>}
                </button>
              );
            })}
          </div>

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
                set('course', value ? String(value.id) : undefined)
              }
              getOptionLabel={(option) => option.name}
              getOptionKey={(option) => option.id}
              isOptionEqualToValue={(a, b) => a.id === b.id}
              noOptionsText={t('MYSESSIONS.FILTERS.NO_COURSES_FOUND')}
              renderInput={(field) => (
                <TextField {...field} label={t('MYSESSIONS.FILTERS.COURSE')} />
              )}
            />
            {filtered && (
              <Button
                size="small"
                className="ts-filters__clear"
                startIcon={<FilterAltOffRounded />}
                onClick={clear}
              >
                {t('PEOPLE_FILTER.CLEAR')}
              </Button>
            )}
          </div>
        </div>

        {view === 'list' ? (
          <>
            {status === 'upcoming' && (
              // Further away it would only repeat the first row
              <NextUp filters={filters} withinHours={24} />
            )}
            <SessionsList filters={filters} grouped parentNames={parentNames} />
          </>
        ) : (
          <div className="ss-calendar">
            <SessionsCalendarContainer
              filters={filters}
              enableWeekView
              ownLessons
            />
          </div>
        )}
      </div>
    </section>
  );
};

export default TutorSessions;
