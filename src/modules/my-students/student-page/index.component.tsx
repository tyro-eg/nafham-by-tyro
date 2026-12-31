import { FC, ReactNode, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Alert, Avatar, Button, Skeleton } from '@mui/material';
import {
  AccessTimeRounded,
  AddTaskRounded,
  ArrowBackRounded,
  ArrowForwardRounded,
  AssignmentRounded,
  CalendarMonthRounded,
  ChatBubbleOutlineRounded,
  CheckCircleRounded,
  FamilyRestroomRounded,
  FolderOpenRounded,
  Inventory2Rounded,
  PaymentsRounded,
  SchoolRounded,
  UploadFileRounded,
} from '@mui/icons-material';

import { useRtlClass } from '../../../assets/utils/utils';
import { useAssignments } from '../../../hooks/useAssignments';
import { useMaterials } from '../../../hooks/useMaterials';
import { useMyStudents } from '../../../hooks/useMyStudents';
import { useStartConversation } from '../../../hooks/useStreamChat';
import { hoursLeft } from '../../../lib/package-hours';
import PeopleFilter from '../../../component/people-filter/people-filter.component';
import type { PeoplePick } from '../../../component/people-filter/people';
import { formatHours } from '../../dashboard/dashboard.utils';
import { statusChip } from '../../homework/homework.utils';
import { formatDay } from '../../materials/materials.utils';
import PackageListCard from '../../packages/packages-list/packages-list-card/packages-list-card.component';
import { initialsOf, studentName, toneOf } from '../my-students.utils';
import StudentWork, { StudentWorkKind } from '../student-work.component';
import LessonRows from './lesson-rows.component';

import '../my-students.styles.scss';
import './student-page.styles.scss';

const ROWS = 4;

interface PanelProps {
  title: string;
  icon: ReactNode;
  link?: { to: string; label: string };
  children: ReactNode;
}

const Panel: FC<PanelProps> = ({ title, icon, link, children }) => (
  <section className="st-panel">
    <header className="st-panel__head">
      <h2 className="st-panel__title">
        <span aria-hidden="true">{icon}</span>
        {title}
      </h2>
      {link && (
        <Link to={link.to} className="st-panel__link">
          {link.label}
          <ArrowForwardRounded className="st-flip" aria-hidden="true" />
        </Link>
      )}
    </header>
    {children}
  </section>
);

/**
 * One student, all in one place: who they are and whose child, their
 * courses with the hours and weekly times, lessons, homework and materials
 * (24 Dec 2026: this replaced a tutor's My Courses page). The filter on top
 * moves to another student, or to another child of the same parent.
 */
const StudentPage: FC = () => {
  const { t, i18n } = useTranslation();
  const rtlClass = useRtlClass();
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const studentId = Number(id);
  const chat = useStartConversation();
  const locale = `${i18n.language}-u-nu-latn`;

  const { students, people, packages, isLoading, isError } = useMyStudents();
  const student = students.find((s) => s.id === studentId);
  const [work, setWork] = useState<StudentWorkKind | null>(null);
  const [showPast, setShowPast] = useState(false);
  // Picking a parent waits for one of their children to be picked
  const [familyId, setFamilyId] = useState<number | undefined>();

  const homework = useAssignments(
    { student_id: studentId },
    { pageSize: ROWS },
  );
  const materials = useMaterials({ student_id: studentId }, !!student);

  const { running, past } = useMemo(() => {
    const own = packages
      .filter((pkg) => pkg.student?.id === studentId)
      .sort((a, b) => b.created_at.localeCompare(a.created_at));
    return {
      running: own.filter((pkg) => hoursLeft(pkg) > 0),
      past: own.filter((pkg) => hoursLeft(pkg) <= 0),
    };
  }, [packages, studentId]);

  const goTo = (pick: PeoplePick) => {
    const children = people.filter((p) => p.familyId === pick.familyId);
    const target =
      pick.studentId ??
      (pick.familyId && children.length === 1 ? children[0].id : undefined);
    setFamilyId(target ? undefined : pick.familyId);
    if (target && target !== studentId) navigate(`/my_students/${target}`);
  };

  const back = (
    <Button
      component={Link}
      to="/my_students"
      startIcon={<ArrowBackRounded className="st-flip" />}
      className="st-back"
    >
      {t('MY_STUDENTS.TITLE')}
    </Button>
  );

  if (isLoading || !student) {
    return (
      <div className={`my-students student-page ${rtlClass}`}>
        <div className="container ms-container">
          <div className="st-top">{back}</div>
          {isLoading ? (
            <Skeleton variant="rounded" height={220} />
          ) : isError ? (
            <Alert severity="error">{t('MY_STUDENTS.ERROR')}</Alert>
          ) : (
            <div className="ms-empty">
              <h2>{t('MY_STUDENTS.PAGE.NOT_FOUND_TITLE')}</h2>
              <p>{t('MY_STUDENTS.PAGE.NOT_FOUND_TEXT')}</p>
            </div>
          )}
        </div>
      </div>
    );
  }

  const name = studentName(student);
  const siblings = students.filter(
    (s) =>
      !!s.familyId && s.familyId === student.familyId && s.id !== studentId,
  );
  const hasCourse = running.length + past.length > 0;
  const files = materials.data?.data ?? [];
  const facts = [
    {
      key: 'left',
      tone: 'sun',
      icon: <AccessTimeRounded />,
      value: t('MY_STUDENTS.CARD.HOURS_OF', {
        left: formatHours(student.hoursRemaining),
        total: formatHours(student.hoursPurchased),
      }),
      label: t('MY_STUDENTS.CARD.HOURS_LEFT'),
    },
    {
      key: 'lessons',
      tone: 'mint',
      icon: <CheckCircleRounded />,
      value: String(student.completedSessions),
      label: t('MY_STUDENTS.PAGE.LESSONS_DONE'),
    },
    {
      key: 'taught',
      tone: 'lilac',
      icon: <SchoolRounded />,
      value: formatHours(student.hoursTaught),
      label: t('MY_STUDENTS.STATS.HOURS_TAUGHT'),
    },
    {
      key: 'next',
      tone: 'sky',
      icon: <CalendarMonthRounded />,
      value: student.nextSessionAt
        ? new Date(student.nextSessionAt).toLocaleString(locale, {
            weekday: 'short',
            hour: 'numeric',
            minute: '2-digit',
          })
        : '–',
      label: t('MY_STUDENTS.CARD.NEXT'),
    },
  ];

  return (
    <div className={`my-students student-page ${rtlClass}`}>
      <div className="container ms-container">
        <div className="st-top">
          {back}
          <PeopleFilter
            people={people}
            value={{
              studentId: familyId ? undefined : studentId,
              familyId: familyId ?? student.familyId,
            }}
            onChange={goTo}
          />
        </div>

        <header className="st-hero">
          <div className="st-hero__who">
            <Avatar
              src={student.avatar}
              alt=""
              className={`st-hero__avatar ms-card__avatar--${toneOf(student.id)}`}
            >
              {initialsOf(student)}
            </Avatar>
            <div className="st-hero__text">
              <h1 className="st-hero__name">
                <bdi>{name}</bdi>
                <span
                  className={`ms-card__status ms-card__status--${
                    student.active ? 'active' : 'inactive'
                  }`}
                >
                  {student.active
                    ? t('MY_STUDENTS.STATUS.ACTIVE')
                    : t('MY_STUDENTS.STATUS.INACTIVE')}
                </span>
              </h1>
              {student.parentName && (
                <p className="st-hero__parent">
                  <FamilyRestroomRounded aria-hidden="true" />
                  <span dir="auto">
                    {t('MY_STUDENTS.CARD.PARENT', { name: student.parentName })}
                  </span>
                  {siblings.length > 0 && (
                    <span className="st-hero__siblings">
                      {t('MY_STUDENTS.PAGE.ALSO')}{' '}
                      {siblings.map((s) => (
                        <Link key={s.id} to={`/my_students/${s.id}`} dir="auto">
                          {s.firstName}
                        </Link>
                      ))}
                    </span>
                  )}
                </p>
              )}
              {student.rates.length > 0 && (
                <p className="st-hero__rate">
                  <PaymentsRounded aria-hidden="true" />
                  <span>{t('MY_STUDENTS.CARD.RATE')}:</span>
                  {student.rates.map((r) => (
                    <span
                      key={`${r.course}-${r.rate}`}
                      className="st-hero__rate-item"
                    >
                      {student.rates.length > 1 && r.course && (
                        <bdi>{r.course} </bdi>
                      )}
                      <strong>
                        {t('MY_STUDENTS.CARD.RATE_VALUE', {
                          rate: r.rate.toLocaleString(locale, {
                            maximumFractionDigits: 2,
                          }),
                          currency: r.currency,
                        })}
                      </strong>
                    </span>
                  ))}
                </p>
              )}
            </div>
          </div>
          <div className="st-hero__actions">
            {hasCourse && (
              <>
                <Button
                  variant="contained"
                  startIcon={<UploadFileRounded />}
                  onClick={() => setWork('material')}
                >
                  {t('MY_STUDENTS.CARD.UPLOAD')}
                </Button>
                <Button
                  variant="outlined"
                  startIcon={<AddTaskRounded />}
                  onClick={() => setWork('homework')}
                >
                  {t('MY_STUDENTS.CARD.HOMEWORK')}
                </Button>
              </>
            )}
            {/* The chat opens when the family pays, not with a trial */}
            {chat.isAvailable && hasCourse && (
              <Button
                variant="outlined"
                startIcon={<ChatBubbleOutlineRounded />}
                disabled={chat.isStarting}
                onClick={() =>
                  chat.startConversation(
                    student.id,
                    student.courses[0]?.subject,
                  )
                }
              >
                {t('MESSAGES.MESSAGE_BUTTON')}
              </Button>
            )}
          </div>
        </header>

        <div className="ms-stats">
          {facts.map((fact) => (
            <div key={fact.key} className={`ms-stat ms-stat--${fact.tone}`}>
              <span className="ms-stat__icon" aria-hidden="true">
                {fact.icon}
              </span>
              <div>
                <span className="ms-stat__value st-fact">{fact.value}</span>
                <span className="ms-stat__label">{fact.label}</span>
              </div>
            </div>
          ))}
        </div>

        <div className="st-grid">
          <div className="st-col">
            <Panel
              title={t('MY_STUDENTS.PAGE.COURSES')}
              icon={<Inventory2Rounded />}
            >
              {running.length === 0 && (
                <p className="st-empty">{t('MY_STUDENTS.PAGE.NO_COURSES')}</p>
              )}
              <div className="st-courses">
                {running.map((pkg) => (
                  <PackageListCard key={pkg.id} packageData={pkg} hidePerson />
                ))}
              </div>
              {past.length > 0 && (
                <>
                  <Button
                    className="st-past"
                    aria-expanded={showPast}
                    onClick={() => setShowPast((open) => !open)}
                  >
                    {t(
                      showPast
                        ? 'MY_STUDENTS.PAGE.HIDE_PAST'
                        : 'MY_STUDENTS.PAGE.SHOW_PAST',
                      { count: past.length },
                    )}
                  </Button>
                  {showPast && (
                    <div className="st-courses">
                      {past.map((pkg) => (
                        <PackageListCard
                          key={pkg.id}
                          packageData={pkg}
                          hidePerson
                        />
                      ))}
                    </div>
                  )}
                </>
              )}
            </Panel>
          </div>

          <aside className="st-col">
            <Panel
              title={t('NAVIGATION.SECTION.SESSIONS')}
              icon={<CalendarMonthRounded />}
              link={{
                to: `/my_sessions?student=${studentId}`,
                label: t('DASHBOARD.VIEW_ALL'),
              }}
            >
              <h3 className="st-sub">{t('MY_STUDENTS.PAGE.COMING_UP')}</h3>
              <LessonRows
                studentId={studentId}
                status="upcoming"
                count={ROWS}
                empty={t('MY_STUDENTS.PAGE.NO_UPCOMING')}
              />
              <h3 className="st-sub">{t('MY_STUDENTS.PAGE.TAUGHT')}</h3>
              <LessonRows
                studentId={studentId}
                status="completed"
                count={ROWS}
                empty={t('MY_STUDENTS.PAGE.NO_TAUGHT')}
              />
            </Panel>

            <Panel
              title={t('NAVIGATION.HOMEWORK')}
              icon={<AssignmentRounded />}
              link={{
                to: `/homework?student=${studentId}`,
                label: t('DASHBOARD.VIEW_ALL'),
              }}
            >
              {homework.isLoading ? (
                <Skeleton variant="rounded" height={64} />
              ) : homework.isError ? (
                <p className="st-empty">
                  {t('MYPACKAGES.FILES.HOMEWORK_FAILED')}
                </p>
              ) : homework.assignments.length === 0 ? (
                <p className="st-empty">{t('MY_STUDENTS.PAGE.NO_HOMEWORK')}</p>
              ) : (
                <ul className="st-rows">
                  {homework.assignments.slice(0, ROWS).map((item) => {
                    const chip = statusChip(item, 'tutor');
                    return (
                      <li key={item.slug}>
                        <Link to={`/homework/${item.slug}`} className="st-row">
                          <span className="st-row__text">
                            <strong dir="auto">{item.title}</strong>
                            <span>
                              {t('MYPACKAGES.FILES.DUE', {
                                date: formatDay(item.due_at, i18n.language),
                              })}
                            </span>
                          </span>
                          <span className={`st-chip st-chip--${chip.tone}`}>
                            {t(`HOMEWORK.STATUS.${chip.key}`, chip.values)}
                          </span>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              )}
            </Panel>

            <Panel
              title={t('NAVIGATION.MATERIALS')}
              icon={<FolderOpenRounded />}
              link={{
                to: `/materials?student=${studentId}`,
                label: t('DASHBOARD.VIEW_ALL'),
              }}
            >
              {materials.isLoading ? (
                <Skeleton variant="rounded" height={64} />
              ) : materials.isError ? (
                <p className="st-empty">{t('MATERIALS.LOAD_FAILED')}</p>
              ) : files.length === 0 ? (
                <p className="st-empty">{t('MY_STUDENTS.PAGE.NO_MATERIALS')}</p>
              ) : (
                <ul className="st-rows">
                  {files.slice(0, ROWS).map((file) => (
                    <li key={file.id}>
                      <a
                        href={file.file?.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="st-row"
                      >
                        <span className="st-row__text">
                          <strong dir="auto">{file.title}</strong>
                          <span>
                            {formatDay(file.created_at, i18n.language)}
                          </span>
                        </span>
                      </a>
                    </li>
                  ))}
                </ul>
              )}
            </Panel>
          </aside>
        </div>
      </div>

      {work && (
        <StudentWork
          studentId={studentId}
          kind={work}
          courseId={
            running.length === 1 ? running[0].grade_subject?.id : undefined
          }
          onClose={() => setWork(null)}
        />
      )}
    </div>
  );
};

export default StudentPage;
