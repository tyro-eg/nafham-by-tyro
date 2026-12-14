import { FC, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  Button,
  Dialog,
  InputAdornment,
  MenuItem,
  Skeleton,
  TextField,
} from '@mui/material';
import {
  AddRounded,
  ArrowForwardRounded,
  EventRounded,
  MenuBookRounded,
  PersonRounded,
  SearchRounded,
} from '@mui/icons-material';

import { useAppSelector } from '../../redux/store';
import { selectCurrentUser } from '../../redux/user/user.selectors';
import {
  assignmentErrorMessage,
  useAssignmentSummary,
  useAssignments,
  type Assignment,
} from '../../hooks/useAssignments';
import { useTutorStudents } from '../../hooks/useTutorStudents';
import { useActiveChild, useFamily } from '../../hooks/useFamily';
import { useAllPackages } from '../../hooks/usePackages';
import { useRtlClass } from '../../assets/utils/utils';
import { snackActions } from '../../assets/utils/toaster';
import AssignHomeworkModal from '../../modals/assign-homework-modal/assign-homework-modal.component';
import HomeworkBank from './homework-bank/index.component';
import type { BankItem } from '../../hooks/useHomeworkBank';
import {
  courseOptions,
  formatDateTime,
  formatRelative,
  fullName,
  feedbackHint,
  statusChip,
  marksStrips,
  studentFilter,
  summaryItems,
  ALL,
  listFilters,
  NO_PICK,
  pickStatus,
  pickTile,
  shownPick,
  type StatusFilter,
} from './homework.utils';
import MarksTrendStrip from './marks-trend.component';
import emptyArt from '../../assets/images/newLanding/rafiki.svg?url';

import './homework.styles.scss';

// The tutor's tabs: their set homework, and the bank (?tab=bank)
const BANK_TAB = 'bank';

const STATUS_FILTERS: StatusFilter[] = [
  ALL,
  'assigned',
  'submitted',
  'reviewed',
];

/**
 * Homework list for both roles. Tutors see every assignment they set,
 * filter by student and status, and open the "Assign homework" modal.
 * Students see their own assignments with due dates and feedback state.
 * Each card opens the detail page at /homework/:slug. Tutors also have a
 * Bank tab: homework built to set later, in their own categories.
 */
const Homework: FC = () => {
  const { t, i18n } = useTranslation();
  const rtlClass = useRtlClass();
  const currentUser = useAppSelector(selectCurrentUser);
  const isTutor = currentUser?.type === 'Tutor';
  const isParent = currentUser?.type === 'Parent';
  const viewer = isTutor ? 'tutor' : 'student';

  // A summary tile or a status: one at a time
  const [chosen, setPick] = useState(NO_PICK);
  // The family page links here with ?student=<child id>
  const [searchParams, setSearchParams] = useSearchParams();
  const showBank = isTutor && searchParams.get('tab') === BANK_TAB;
  const openTab = (bank: boolean) =>
    setSearchParams(
      (params) => {
        if (bank) params.set('tab', BANK_TAB);
        else params.delete('tab');
        return params;
      },
      { replace: true },
    );
  // "Assign" on bank homework opens the form filled in from it
  const [assignFromBank, setAssignFromBank] = useState<BankItem | null>(null);
  const [pickedStudent, setStudentId] = useState(
    () => searchParams.get('student') ?? ALL,
  );
  // A parent picks among their children, as a tutor among their students
  const family = useFamily(isParent);
  const activeChild = useActiveChild(
    isParent ? family.data?.children : undefined,
  );
  const studentId = studentFilter(pickedStudent, {
    isParent,
    allChildren: activeChild.all,
  });
  const [courseId, setCourseId] = useState(ALL);
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const [assignOpen, setAssignOpen] = useState(false);

  // Search as they type, once they pause
  useEffect(() => {
    const timer = window.setTimeout(() => setQuery(search.trim()), 300);
    return () => window.clearTimeout(timer);
  }, [search]);

  const summary = useAssignmentSummary(Boolean(currentUser));
  const counts = summaryItems(summary.data, viewer);
  // A tile that is no longer shown (another child, or its count fell to 0)
  // no longer filters the list
  const pick = shownPick(chosen, counts, summary.data !== undefined);
  const assignmentsQuery = useAssignments(
    listFilters({ pick, studentId, courseId, query }),
  );
  // Marks over time: the student's own, or the children's (one when picked)
  const marks = isTutor
    ? []
    : marksStrips(summary.data, studentId !== ALL ? studentId : undefined);
  const { students: tutorStudents } = useTutorStudents(isTutor);
  const students = useMemo(
    () =>
      isTutor
        ? tutorStudents
        : (family.data?.children ?? []).map((child) => ({
            id: child.id,
            name: fullName(child),
          })),
    [isTutor, tutorStudents, family.data],
  );
  const packages = useAllPackages(Boolean(currentUser));
  const courses = useMemo(
    () =>
      courseOptions(
        packages.data?.data ?? [],
        studentId !== ALL ? studentId : undefined,
      ),
    [packages.data, studentId],
  );
  // A course the picked student does not take is dropped
  useEffect(() => {
    if (courseId !== ALL && !courses.some((c) => String(c.id) === courseId)) {
      setCourseId(ALL);
    }
  }, [courses, courseId]);
  // A parent with one child picked in the header sees only that child's
  const showStudents =
    (isTutor || (isParent && activeChild.all)) && students.length > 1;

  useEffect(() => {
    if (assignmentsQuery.isError) {
      snackActions.error(
        assignmentErrorMessage(
          assignmentsQuery.error,
          t('HOMEWORK.LOAD_FAILED'),
        ),
      );
    }
  }, [assignmentsQuery.isError, assignmentsQuery.error, t]);

  const now = useMemo(() => new Date(), []);
  const { assignments, total } = assignmentsQuery;

  const loading = assignmentsQuery.isLoading;
  const filtered =
    pick.tile !== null ||
    pick.status !== ALL ||
    studentId !== ALL ||
    courseId !== ALL ||
    Boolean(query);

  const renderCard = (assignment: Assignment) => {
    const chip = statusChip(assignment, viewer, now);
    const person = isTutor ? assignment.student : assignment.tutor;
    const showReview = isTutor && assignment.status === 'submitted';
    // The tutor sees whether the student read or answered the feedback
    const hint = isTutor ? feedbackHint(assignment) : null;

    return (
      <li key={assignment.slug} className="hw-card">
        <Link to={`/homework/${assignment.slug}`} className="hw-card__link">
          <div className="hw-card__top">
            <h3 className="hw-card__title" dir="auto">
              {assignment.title}
            </h3>
            <span className="hw-card__chips">
              {isParent && (
                <span className="hw-chip hw-chip--sky">
                  {assignment.student.first_name}
                </span>
              )}
              <span className={`hw-chip hw-chip--${chip.tone}`}>
                {t(`HOMEWORK.STATUS.${chip.key}`, chip.values)}
              </span>
              {assignment.late && (
                <span className="hw-chip hw-chip--coral">
                  {t('HOMEWORK.STATUS.LATE')}
                </span>
              )}
              {hint && (
                <span
                  className={`hw-chip hw-chip--${hint === 'REPLIED' ? 'sun' : 'mint'}`}
                >
                  {t(`HOMEWORK.FEEDBACK_THREAD.HINT_${hint}`)}
                </span>
              )}
            </span>
          </div>

          <dl className="hw-card__facts">
            <div>
              <dt>
                <PersonRounded aria-hidden="true" />
                {isTutor
                  ? t('HOMEWORK.CARD.STUDENT')
                  : t('HOMEWORK.CARD.TUTOR')}
              </dt>
              <dd>{fullName(person)}</dd>
            </div>
            <div>
              <dt>
                <MenuBookRounded aria-hidden="true" />
                {t('HOMEWORK.CARD.COURSE')}
              </dt>
              <dd dir="auto">{assignment.grade_subject.full_course_name}</dd>
            </div>
            <div>
              <dt>
                <EventRounded aria-hidden="true" />
                {t('HOMEWORK.CARD.DUE')}
              </dt>
              <dd>
                <span className="hw-card__relative">
                  {formatRelative(assignment.due_at, i18n.language)}
                </span>
                <span className="hw-card__absolute">
                  {formatDateTime(assignment.due_at, i18n.language)}
                </span>
              </dd>
            </div>
          </dl>

          {showReview && (
            <span className="hw-card__cta">
              {t('HOMEWORK.CARD.REVIEW')}
              <ArrowForwardRounded aria-hidden="true" />
            </span>
          )}
        </Link>
      </li>
    );
  };

  return (
    <div className={`homework ${rtlClass}`}>
      <div className="container hw-container">
        <header className="hw-header">
          <div>
            <h1 className="hw-header__title">
              {t('HOMEWORK.TITLE')}
              {!loading && !showBank && (
                <span className="hw-header__count">{total}</span>
              )}
            </h1>
            <p className="hw-header__subtitle">
              {isTutor
                ? t('HOMEWORK.SUBTITLE_TUTOR')
                : t('HOMEWORK.SUBTITLE_STUDENT')}
            </p>
          </div>
          {isTutor && (
            <Button
              variant="contained"
              className="hw-header__assign"
              startIcon={<AddRounded />}
              onClick={() => setAssignOpen(true)}
            >
              {t('HOMEWORK.ASSIGN')}
            </Button>
          )}
        </header>

        {isTutor && (
          <div
            className="hw-segment hw-tabs"
            role="tablist"
            aria-label={t('HOMEWORK.TABS.LABEL')}
          >
            {[false, true].map((bank) => (
              <button
                key={String(bank)}
                type="button"
                role="tab"
                aria-selected={showBank === bank}
                className={`hw-segment__btn${
                  showBank === bank ? ' hw-segment__btn--on' : ''
                }`}
                onClick={() => openTab(bank)}
              >
                {bank ? t('HOMEWORK.TABS.BANK') : t('HOMEWORK.TABS.SET')}
              </button>
            ))}
          </div>
        )}

        {showBank && <HomeworkBank onAssign={setAssignFromBank} />}

        {!showBank && counts.length > 0 && (
          <ul className="hw-summary" aria-label={t('HOMEWORK.SUMMARY.LABEL')}>
            {counts.map((item) => (
              <li key={item.key}>
                <button
                  type="button"
                  className={`hw-summary__item hw-summary__item--${item.key}`}
                  aria-pressed={pick.tile === item.key}
                  onClick={() => setPick(pickTile(pick, item.key))}
                >
                  <strong>{item.count}</strong>
                  {t(
                    `HOMEWORK.SUMMARY.${viewer.toUpperCase()}.${item.key.toUpperCase()}`,
                  )}
                </button>
              </li>
            ))}
          </ul>
        )}

        {!showBank && (
          <>
            {marks.length > 0 && (
              <div
                className="hw-trend-row"
                aria-label={t('HOMEWORK.MARKS.TITLE')}
              >
                {marks.map((strip) => (
                  <MarksTrendStrip
                    key={strip.key}
                    name={strip.name}
                    marks={strip.marks}
                    trend={strip.trend}
                  />
                ))}
              </div>
            )}

            <div className="hw-toolbar">
              <TextField
                size="small"
                className="hw-toolbar__search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={t('HOMEWORK.SEARCH')}
                inputProps={{ 'aria-label': t('HOMEWORK.SEARCH'), dir: 'auto' }}
                InputProps={{
                  startAdornment: (
                    <InputAdornment position="start">
                      <SearchRounded fontSize="small" />
                    </InputAdornment>
                  ),
                }}
              />
              {showStudents && (
                <TextField
                  select
                  size="small"
                  className="hw-toolbar__select"
                  value={studentId}
                  onChange={(e) => setStudentId(e.target.value)}
                  aria-label={
                    isParent
                      ? t('HOMEWORK.FILTER_CHILD')
                      : t('HOMEWORK.FILTER_STUDENT')
                  }
                >
                  <MenuItem value={ALL}>
                    {isParent
                      ? t('HOMEWORK.ALL_CHILDREN')
                      : t('HOMEWORK.ALL_STUDENTS')}
                  </MenuItem>
                  {students.map((student) => (
                    <MenuItem key={student.id} value={String(student.id)}>
                      {student.name}
                    </MenuItem>
                  ))}
                </TextField>
              )}
              {courses.length > 1 && (
                <TextField
                  select
                  size="small"
                  className="hw-toolbar__select"
                  value={courseId}
                  onChange={(e) => setCourseId(e.target.value)}
                  aria-label={t('HOMEWORK.FILTER_COURSE')}
                >
                  <MenuItem value={ALL}>{t('HOMEWORK.ALL_COURSES')}</MenuItem>
                  {courses.map((course) => (
                    <MenuItem key={course.id} value={String(course.id)}>
                      {course.name}
                    </MenuItem>
                  ))}
                </TextField>
              )}
              <div className="hw-segment" role="group">
                {STATUS_FILTERS.map((key) => (
                  <button
                    key={key}
                    type="button"
                    className={`hw-segment__btn${
                      !pick.tile && pick.status === key
                        ? ' hw-segment__btn--on'
                        : ''
                    }`}
                    aria-pressed={!pick.tile && pick.status === key}
                    onClick={() => setPick(pickStatus(key))}
                  >
                    {key === ALL
                      ? t('HOMEWORK.FILTER.ALL')
                      : t(
                          `HOMEWORK.FILTER.${viewer.toUpperCase()}_${key.toUpperCase()}`,
                        )}
                  </button>
                ))}
              </div>
            </div>

            {loading && (
              <div className="hw-grid">
                {[0, 1, 2].map((i) => (
                  <Skeleton key={i} variant="rounded" height={220} />
                ))}
              </div>
            )}

            {!loading && assignments.length === 0 && (
              <div className="hw-empty">
                <img src={emptyArt} alt="" />
                <h2>
                  {filtered
                    ? t('HOMEWORK.NO_MATCH_TITLE')
                    : t(`HOMEWORK.EMPTY_TITLE_${viewer.toUpperCase()}`)}
                </h2>
                <p>
                  {filtered
                    ? t('HOMEWORK.NO_MATCH_TEXT')
                    : t(`HOMEWORK.EMPTY_TEXT_${viewer.toUpperCase()}`)}
                </p>
                {isTutor && !filtered && (
                  <Button
                    variant="contained"
                    startIcon={<AddRounded />}
                    onClick={() => setAssignOpen(true)}
                  >
                    {t('HOMEWORK.ASSIGN')}
                  </Button>
                )}
              </div>
            )}

            {!loading && assignments.length > 0 && (
              <ul className="hw-grid">{assignments.map(renderCard)}</ul>
            )}

            {assignmentsQuery.hasNextPage && (
              <div className="hw-more">
                <Button
                  variant="outlined"
                  onClick={() => assignmentsQuery.fetchNextPage()}
                  disabled={assignmentsQuery.isFetchingNextPage}
                >
                  {assignmentsQuery.isFetchingNextPage
                    ? t('HOMEWORK.LOADING_MORE')
                    : t('HOMEWORK.SHOW_MORE', {
                        shown: assignments.length,
                        total,
                      })}
                </Button>
              </div>
            )}
          </>
        )}
      </div>

      {isTutor && assignOpen && (
        <Dialog
          maxWidth="sm"
          fullWidth
          open
          onClose={() => setAssignOpen(false)}
          aria-labelledby="assign-homework-title"
        >
          <AssignHomeworkModal handleClose={() => setAssignOpen(false)} />
        </Dialog>
      )}

      {isTutor && assignFromBank && (
        <Dialog
          maxWidth="sm"
          fullWidth
          open
          onClose={() => setAssignFromBank(null)}
          aria-labelledby="assign-homework-title"
        >
          <AssignHomeworkModal
            fromBank={assignFromBank}
            handleClose={() => setAssignFromBank(null)}
          />
        </Dialog>
      )}
    </div>
  );
};

export default Homework;
