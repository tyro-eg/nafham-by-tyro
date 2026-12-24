import { FC, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  Alert,
  Button,
  InputAdornment,
  MenuItem,
  Skeleton,
  TextField,
} from '@mui/material';
import {
  AccessTimeRounded,
  CheckCircleRounded,
  FamilyRestroomRounded,
  GroupsRounded,
  SchoolRounded,
  SearchRounded,
} from '@mui/icons-material';

import { useMyStudents } from '../../hooks/useMyStudents';
import { useRtlClass } from '../../assets/utils/utils';
import { formatHours } from '../dashboard/dashboard.utils';
import PeopleFilter from '../../component/people-filter/people-filter.component';
import { readPick, writePick } from '../../component/people-filter/people';
import {
  groupByParent,
  studentName,
  StudentSummary,
} from './my-students.utils';
import StudentCard from './student-card.component';
import StudentWork, { StudentWorkKind } from './student-work.component';
import emptyArt from '../../assets/images/newLanding/rafiki.svg?url';

import './my-students.styles.scss';

const STATUSES = ['all', 'active', 'inactive'] as const;
type StatusFilter = (typeof STATUSES)[number];
const VIEWS = ['students', 'parents'] as const;
type View = (typeof VIEWS)[number];

/**
 * Everyone a tutor teaches: search by the student's or the parent's name,
 * filter by parent, course and status, see them one by one or under their
 * parents. Each card opens the student's page.
 */
const MyStudents: FC = () => {
  const { t } = useTranslation();
  const rtlClass = useRtlClass();
  // The parent and the view live in the address, so Back returns to them
  const [params, setParams] = useSearchParams();
  const pick = readPick(params);
  const view: View = params.get('view') === 'parents' ? 'parents' : 'students';
  const [search, setSearch] = useState('');
  const [course, setCourse] = useState('all');
  const [status, setStatus] = useState<StatusFilter>('all');
  const [work, setWork] = useState<{
    student: StudentSummary;
    kind: StudentWorkKind;
  } | null>(null);

  const { students, people, isLoading, isError } = useMyStudents();

  const setView = (next: View) => {
    const updated = new URLSearchParams(params);
    if (next === 'parents') updated.set('view', next);
    else updated.delete('view');
    setParams(updated, { replace: true });
  };

  const courses = useMemo(
    () =>
      [
        ...new Map(
          students.flatMap((s) => s.courses).map((c) => [c.key, c]),
        ).values(),
      ].sort(
        (a, b) =>
          a.subject.localeCompare(b.subject) || a.level.localeCompare(b.level),
      ),
    [students],
  );

  const visible = useMemo(() => {
    const query = search.trim().toLowerCase();
    return students.filter((s) => {
      if (status !== 'all' && s.active !== (status === 'active')) return false;
      if (pick.familyId && s.familyId !== pick.familyId) return false;
      if (course !== 'all' && !s.courses.some((c) => c.key === course))
        return false;
      return `${studentName(s)} ${s.parentName ?? ''} ${s.email ?? ''}`
        .toLowerCase()
        .includes(query);
    });
  }, [students, search, course, status, pick.familyId]);

  const filtered =
    !!search.trim() || course !== 'all' || status !== 'all' || !!pick.familyId;
  const clear = () => {
    setSearch('');
    setCourse('all');
    setStatus('all');
    setParams(writePick(params, {}), { replace: true });
  };

  const stats = [
    {
      key: 'students',
      tone: 'sky',
      icon: <GroupsRounded />,
      value: String(students.length),
      label: t('MY_STUDENTS.STATS.STUDENTS'),
    },
    {
      key: 'active',
      tone: 'mint',
      icon: <CheckCircleRounded />,
      value: String(students.filter((s) => s.active).length),
      label: t('MY_STUDENTS.STATS.ACTIVE'),
    },
    {
      key: 'remaining',
      tone: 'sun',
      icon: <AccessTimeRounded />,
      value: formatHours(students.reduce((a, s) => a + s.hoursRemaining, 0)),
      label: t('MY_STUDENTS.STATS.HOURS_REMAINING'),
    },
    {
      key: 'taught',
      tone: 'lilac',
      icon: <SchoolRounded />,
      value: formatHours(students.reduce((a, s) => a + s.hoursTaught, 0)),
      label: t('MY_STUDENTS.STATS.HOURS_TAUGHT'),
    },
  ];

  const cards = (list: StudentSummary[], hideParent = false) => (
    <ul className="ms-grid">
      {list.map((student) => (
        <StudentCard
          key={student.id}
          student={student}
          hideParent={hideParent}
          onWork={(who, kind) => setWork({ student: who, kind })}
        />
      ))}
    </ul>
  );

  return (
    <div className={`my-students ${rtlClass}`}>
      <div className="container ms-container">
        <header className="ms-header">
          <div>
            <h1 className="ms-header__title">{t('MY_STUDENTS.TITLE')}</h1>
            <p className="ms-header__subtitle">{t('MY_STUDENTS.SUBTITLE')}</p>
          </div>
          <div
            className="ms-segment"
            role="group"
            aria-label={t('MY_STUDENTS.VIEW.LABEL')}
          >
            {VIEWS.map((key) => (
              <button
                key={key}
                type="button"
                className={`ms-segment__btn${
                  view === key ? ' ms-segment__btn--on' : ''
                }`}
                aria-pressed={view === key}
                onClick={() => setView(key)}
              >
                {key === 'students' ? (
                  <GroupsRounded aria-hidden="true" />
                ) : (
                  <FamilyRestroomRounded aria-hidden="true" />
                )}
                {t(`MY_STUDENTS.VIEW.${key.toUpperCase()}`)}
              </button>
            ))}
          </div>
        </header>

        <div className="ms-stats">
          {stats.map((stat) => (
            <div key={stat.key} className={`ms-stat ms-stat--${stat.tone}`}>
              <span className="ms-stat__icon" aria-hidden="true">
                {stat.icon}
              </span>
              <div>
                {isLoading ? (
                  <Skeleton width={48} height={40} />
                ) : (
                  <span className="ms-stat__value">{stat.value}</span>
                )}
                <span className="ms-stat__label">{stat.label}</span>
              </div>
            </div>
          ))}
        </div>

        <div className="ms-toolbar">
          <TextField
            className="ms-toolbar__search"
            placeholder={t('MY_STUDENTS.SEARCH')}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            size="small"
            slotProps={{
              htmlInput: { 'aria-label': t('MY_STUDENTS.SEARCH') },
              input: {
                startAdornment: (
                  <InputAdornment position="start">
                    <SearchRounded />
                  </InputAdornment>
                ),
              },
            }}
          />
          <PeopleFilter
            parentOnly
            people={people}
            value={pick}
            onChange={(next) =>
              setParams(writePick(params, next), { replace: true })
            }
          />
          <TextField
            select
            size="small"
            className="ms-toolbar__select"
            value={course}
            onChange={(e) => setCourse(e.target.value)}
            slotProps={{
              htmlInput: { 'aria-label': t('MY_STUDENTS.FILTER_COURSE') },
            }}
          >
            <MenuItem value="all">{t('MY_STUDENTS.ALL_COURSES')}</MenuItem>
            {courses.map((c) => (
              <MenuItem key={c.key} value={c.key}>
                {[c.subject, c.level].filter(Boolean).join(' · ')}
              </MenuItem>
            ))}
          </TextField>
          <div className="ms-segment" role="group">
            {STATUSES.map((key) => (
              <button
                key={key}
                type="button"
                className={`ms-segment__btn${
                  status === key ? ' ms-segment__btn--on' : ''
                }`}
                aria-pressed={status === key}
                onClick={() => setStatus(key)}
              >
                {t(`MY_STUDENTS.STATUS.${key.toUpperCase()}`)}
              </button>
            ))}
          </div>
        </div>

        {isError && <Alert severity="error">{t('MY_STUDENTS.ERROR')}</Alert>}

        {isLoading && (
          <div className="ms-grid">
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} variant="rounded" height={260} />
            ))}
          </div>
        )}

        {!isLoading && !isError && visible.length === 0 && (
          <div className="ms-empty">
            <img src={emptyArt} alt="" />
            <h2>
              {students.length === 0
                ? t('MY_STUDENTS.EMPTY_TITLE')
                : t('MY_STUDENTS.NO_MATCH_TITLE')}
            </h2>
            <p>
              {students.length === 0
                ? t('MY_STUDENTS.EMPTY_TEXT')
                : t('MY_STUDENTS.NO_MATCH_TEXT')}
            </p>
            {filtered && (
              <Button variant="outlined" onClick={clear}>
                {t('PEOPLE_FILTER.CLEAR')}
              </Button>
            )}
          </div>
        )}

        {!isLoading && visible.length > 0 && (
          <>
            <p className="ms-found" role="status">
              {t('MY_STUDENTS.FOUND', { count: visible.length })}
              {filtered && (
                <Button size="small" onClick={clear}>
                  {t('PEOPLE_FILTER.CLEAR')}
                </Button>
              )}
            </p>
            {view === 'students' ? (
              cards(visible)
            ) : (
              <div className="ms-families">
                {groupByParent(visible).map((family) => (
                  <section
                    key={family.key}
                    className={`ms-family${
                      family.students.length > 1 ? ' ms-family--more' : ''
                    }`}
                  >
                    <h2 className="ms-family__title">
                      <FamilyRestroomRounded aria-hidden="true" />
                      <span dir="auto">
                        {family.parentName || t('MY_STUDENTS.NO_PARENT')}
                      </span>
                      <span className="ms-family__count">
                        {family.students.length}
                      </span>
                    </h2>
                    {cards(family.students, true)}
                  </section>
                ))}
              </div>
            )}
          </>
        )}
      </div>

      {work && (
        <StudentWork
          studentId={work.student.id}
          kind={work.kind}
          onClose={() => setWork(null)}
        />
      )}
    </div>
  );
};

export default MyStudents;
