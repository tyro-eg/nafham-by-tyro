import { FC, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useSearchParams } from 'react-router-dom';
import { Alert, Button } from '@mui/material';
import {
  CheckRounded,
  EventRounded,
  FamilyRestroomRounded,
  MenuBookRounded,
  PeopleAltRounded,
  ScheduleRounded,
  VerifiedRounded,
} from '@mui/icons-material';

import { useAppSelector } from '../../redux/store';
import { selectCurrentUser } from '../../redux/user/user.selectors';
import { useRtlClass } from '../../assets/utils/utils';
import { useFamily } from '../../hooks/useFamily';
import {
  resetFunnelOnce,
  trackFunnel,
  trackFunnelOnce,
} from '../../lib/funnel';
import {
  useBusyTimes,
  useTrialAllowance,
  useTrialCourses,
  useTrialTutors,
  type TrialRequest,
  type TrialSearch,
} from '../../hooks/useTrial';
import {
  NO_CHOICE,
  TIME_WINDOWS,
  stepsFor,
  clearDraft,
  formatDate,
  emptyDraft,
  formatSlot,
  loadDraft,
  localTimeZone,
  rangeFor,
  replacingAfterSend,
  saveDraft,
  type Step as WizardStep,
  type TrialDraft,
  wantedFirst,
} from './trial.types';
import { DISPATCH_UI } from './dispatch-ui';
import ChildStep from './steps/child-step.component';
import CourseStep from './steps/course-step.component';
import WhenStep from './steps/when-step.component';
import TutorsStep from './steps/tutors-step.component';
import SlotStep from './steps/slot-step.component';
import ConfirmStep from './steps/confirm-step.component';
import RequestSent from './request-sent.component';

import './trial.styles.scss';

const ICONS: Record<WizardStep, JSX.Element> = {
  child: <FamilyRestroomRounded />,
  course: <MenuBookRounded />,
  when: <EventRounded />,
  tutors: <PeopleAltRounded />,
  slot: <ScheduleRounded />,
  confirm: <VerifiedRounded />,
};

/**
 * The free-trial wizard, for visitors and signed-in students alike: course,
 * dates and time of day, then either one time for us to find the
 * instructor (quickest to confirm, or best match) or a tutor and their
 * slot, then confirmation. What is sent is a request the instructor
 * confirms. A visitor creates their account at the last step; the draft
 * is kept for a week, so it survives the sign-up round trip and a new tab.
 */
const TrialPage: FC = () => {
  const { t, i18n } = useTranslation();
  const rtlClass = useRtlClass();
  const locale = `${i18n.language}-u-nu-latn`;
  const currentUser = useAppSelector(selectCurrentUser);
  const isParent = currentUser?.type === 'Parent';
  const steps = stepsFor(isParent);
  const [params, setParams] = useSearchParams();
  const [draft, setDraft] = useState<TrialDraft>(() => {
    let saved = loadDraft();
    // From a tutor's profile (/trial?tutor=12): that tutor is shown first.
    // The course still comes first, since a tutor teaches several.
    const wantTutorId = Number(params.get('tutor'));
    if (Number.isInteger(wantTutorId) && wantTutorId > 0) {
      saved = {
        ...saved,
        ...NO_CHOICE,
        wantTutorId,
        step: saved.courseId === undefined ? 'course' : 'when',
      };
    }
    // From the home's card (/trial?child=8): for that child. Another child's
    // half-filled draft starts again; the same child's carries on.
    const forChild = Number(params.get('child'));
    if (
      isParent &&
      currentUser?.children?.some((c) => c.id === forChild) &&
      saved.childId !== forChild
    ) {
      saved = { ...emptyDraft(), childId: forChild };
    }
    // A parent starts by saying which child; a student never sees that step
    if (isParent && saved.childId === undefined)
      return { ...saved, step: 'child' };
    if (!isParent && saved.step === 'child')
      return { ...saved, step: 'course' };
    return saved;
  });
  const [sent, setSent] = useState<TrialRequest | null>(null);
  const family = useFamily(isParent);
  const child = family.data?.children.find((c) => c.id === draft.childId);

  // Free trials left: said on opening the page, not after every step
  const allowance = useTrialAllowance(
    currentUser?.type === 'Student' || isParent,
  );
  const trialsLeft = Object.fromEntries(
    (allowance.data ?? []).map((a) => [a.student_id, a.left]),
  ) as Record<number, number>;
  const maxTrials = allowance.data?.[0]?.max ?? 3;
  const usedUp =
    !!allowance.data?.length && allowance.data.every((a) => a.left === 0);
  const childUsedUp =
    isParent && draft.childId !== undefined && trialsLeft[draft.childId] === 0;
  // An approved extra trial nobody took, picked again: it keeps the approval
  const keepsApproval = draft.replacingId !== undefined;
  // Out of free trials: the student, or the parent's chosen child, has none left
  const outOfTrials = isParent ? childUsedUp : usedUp;
  // Past the limit, the request goes to our team before any instructor
  // (unless it keeps an approval they already have)
  const pastLimit = outOfTrials && !keepsApproval;

  // The lessons already booked for the student (or the parent's chosen
  // child): no trial can be asked for at those times
  const busyTimes = useBusyTimes(
    currentUser?.type === 'Student' ||
      (isParent && draft.childId !== undefined),
    isParent ? draft.childId : undefined,
  );
  const busy = busyTimes.data;

  useEffect(() => {
    saveDraft(draft);
  }, [draft]);

  // A parent with one child has nothing to choose: that child is picked and
  // the "which child" step passed (they can still go back to it)
  const children = family.data?.children;
  useEffect(() => {
    if (!isParent || children?.length !== 1) return;
    setDraft((prev) =>
      prev.childId !== undefined
        ? prev
        : {
            ...prev,
            childId: children[0].id,
            step: prev.step === 'child' ? 'course' : prev.step,
          },
    );
  }, [isParent, children]);

  // The funnel: the flow was opened, and each step as it is reached
  useEffect(() => {
    trackFunnelOnce('trial', 'trial_started', {
      parent: isParent,
      guest: !currentUser,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    trackFunnel('trial_step_viewed', { step: draft.step });
  }, [draft.step]);

  // The link's tutor is in the draft now; keep the address clean
  useEffect(() => {
    if (params.has('tutor') || params.has('child'))
      setParams({}, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const update = (patch: Partial<TrialDraft>) =>
    setDraft((prev) => ({ ...prev, ...patch }));
  const goTo = (step: WizardStep) => {
    update({ step });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const coursesQuery = useTrialCourses();
  const course = coursesQuery.data?.find((item) => item.id === draft.courseId);

  const range = useMemo(
    () => rangeFor(draft.day, draft.date),
    [draft.day, draft.date],
  );
  const hours = TIME_WINDOWS[draft.window];
  const search = useMemo<TrialSearch | null>(() => {
    if (!course) return null;
    const window = TIME_WINDOWS[draft.window];
    return {
      grade_subject_id: course.id,
      exam_board_id: draft.examBoardId,
      from: range.from,
      to: range.to,
      start_hour: window.start,
      end_hour: window.end,
      time_zone: localTimeZone(),
    };
  }, [course, draft.examBoardId, range, draft.window]);

  const stepIndex = steps.indexOf(draft.step);
  const tutorsQuery = useTrialTutors(
    stepIndex >= steps.indexOf('tutors') ? search : null,
  );
  const tutor = tutorsQuery.data?.find((item) => item.id === draft.tutorId);
  const listedTutors = useMemo(
    () => wantedFirst(tutorsQuery.data, draft.wantTutorId),
    [tutorsQuery.data, draft.wantTutorId],
  );

  if (currentUser?.type === 'Tutor') {
    return (
      <div className={`trial ${rtlClass}`}>
        <div className="trial__container container">
          <div className="trial__card trial__card--center">
            <p>{t('TRIAL.TUTOR_ACCOUNT')}</p>
            <Button
              component={Link}
              to="/dashboard"
              className="trial__cta"
              variant="contained"
            >
              {t('NAVIGATION.DASHBOARD')}
            </Button>
          </div>
        </div>
      </div>
    );
  }

  if (usedUp && !sent && !draft.exception && !keepsApproval) {
    return (
      <div className={`trial ${rtlClass}`}>
        <div className="trial__container container">
          <div className="trial__card trial__out">
            <h1 className="trial__step-title">{t('TRIAL.NO_TRIALS.TITLE')}</h1>
            <p className="trial__hint">
              {t(isParent ? 'TRIAL.NO_TRIALS.PARENT' : 'TRIAL.NO_TRIALS.TEXT', {
                count: maxTrials,
              })}
            </p>
            <div className="trial__actions">
              <Button
                component={Link}
                to="/dashboard"
                className="trial__back"
                variant="outlined"
              >
                {t('NAVIGATION.DASHBOARD')}
              </Button>
              <Button
                component={Link}
                to="/buy"
                className="trial__cta"
                variant="contained"
              >
                {t('TRIAL.NO_TRIALS.BUY')}
              </Button>
            </div>
            <p className="trial__hint trial__out-ask">
              {t('TRIAL.NO_TRIALS.ASK_HINT')}{' '}
              <Button
                variant="text"
                className="trial__link"
                onClick={() =>
                  update({
                    exception: true,
                    step: isParent ? 'child' : 'course',
                  })
                }
              >
                {t('TRIAL.NO_TRIALS.ASK')}
              </Button>
            </p>
          </div>
        </div>
      </div>
    );
  }

  if (sent) {
    return (
      <div className={`trial ${rtlClass}`}>
        <div className="trial__container container">
          <div className="trial__card trial__card--success">
            <RequestSent
              request={sent}
              onMoved={setSent}
              onRetry={() => {
                setSent(null);
                // An approved extra trial that again found no instructor is
                // picked again from the request just sent, not the old one
                update({
                  ...NO_CHOICE,
                  step: 'tutors',
                  replacingId: replacingAfterSend(sent),
                });
              }}
            />
          </div>
        </div>
      </div>
    );
  }

  const labels: Record<WizardStep, string> = {
    child: t('TRIAL.STEPS.CHILD'),
    course: t('TRIAL.STEPS.COURSE'),
    when: t('TRIAL.STEPS.WHEN'),
    tutors: t('TRIAL.STEPS.TUTOR'),
    slot: t('TRIAL.STEPS.SLOT'),
    confirm: t('TRIAL.STEPS.CONFIRM'),
  };

  /** What the student has picked so far, shown beside each step */
  const board = course?.exam_boards.find((b) => b.id === draft.examBoardId);
  const chosen: Record<WizardStep, string | undefined> = {
    child: child ? `${child.first_name} ${child.last_name}`.trim() : undefined,
    course:
      course && `${course.full_course_name}${board ? ` · ${board.name}` : ''}`,
    when: `${
      draft.day === 'date'
        ? formatDate(draft.date, locale)
        : t(`TRIAL.WHEN.${draft.day.toUpperCase()}`)
    } · ${t(`TRIAL.WHEN.${draft.window.toUpperCase()}`)}`,
    tutors: (() => {
      const label = draft.dispatch && DISPATCH_UI[draft.dispatch].label;
      if (label) return t(label);
      return tutor
        ? `${tutor.first_name} ${tutor.last_name}`.trim()
        : undefined;
    })(),
    slot: draft.startTime ? formatSlot(draft.startTime, locale) : undefined,
    confirm: undefined,
  };

  return (
    <div className={`trial ${rtlClass}`}>
      <div className="trial__container container">
        <header className="trial__header">
          <span className="trial__eyebrow">{t('TRIAL.EYEBROW')}</span>
          <h1 className="trial__title">{t('TRIAL.TITLE')}</h1>
          <p className="trial__subtitle">{t('TRIAL.SUBTITLE')}</p>
        </header>

        {pastLimit && (
          <Alert severity="info" className="trial__exception">
            {t('TRIAL.EXCEPTION.BANNER', { count: maxTrials })}
          </Alert>
        )}

        <div className="trial__layout">
          <aside className="trial__rail">
            <p className="trial__rail-title">{t('TRIAL.SUMMARY')}</p>
            <ol className="trial__progress">
              {steps.map((step, index) => {
                const state =
                  index < stepIndex
                    ? 'done'
                    : index === stepIndex
                      ? 'active'
                      : 'todo';
                return (
                  <li key={step} className={`trial__progress-item is-${state}`}>
                    <button
                      type="button"
                      className="trial__progress-btn"
                      disabled={index >= stepIndex}
                      onClick={() => goTo(step)}
                    >
                      <span className="trial__progress-icon">
                        {state === 'done' ? <CheckRounded /> : ICONS[step]}
                      </span>
                      <span className="trial__progress-text">
                        <span className="trial__progress-label">
                          {labels[step]}
                        </span>
                        {step !== 'confirm' && (
                          <span className="trial__progress-value">
                            {chosen[step] ?? t('TRIAL.PENDING')}
                          </span>
                        )}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ol>
          </aside>

          <section className="trial__card" key={draft.step}>
            <div className="trial__step-head">
              <span className="trial__step-icon">{ICONS[draft.step]}</span>
              <span className="trial__step-count">
                {t('TRIAL.STEP_COUNT', {
                  step: stepIndex + 1,
                  count: steps.length,
                })}
              </span>
            </div>
            {draft.step === 'child' && (
              <ChildStep
                childId={draft.childId}
                trialsLeft={trialsLeft}
                onNext={(childId) => {
                  update({
                    childId,
                    // Another child: the tutors and time are looked up afresh
                    ...(childId === draft.childId
                      ? {}
                      : { ...NO_CHOICE, replacingId: undefined }),
                  });
                  goTo('course');
                }}
              />
            )}
            {draft.step === 'course' && (
              <CourseStep
                // Remount once the catalog is in, so a saved course fills the dropdowns
                key={coursesQuery.data ? 'ready' : 'loading'}
                courses={coursesQuery.data}
                loading={coursesQuery.isLoading}
                courseId={draft.courseId}
                examBoardId={draft.examBoardId}
                onNext={(courseId, examBoardId) => {
                  const same =
                    courseId === draft.courseId &&
                    examBoardId === draft.examBoardId;
                  update({
                    courseId,
                    examBoardId,
                    ...(same ? {} : NO_CHOICE),
                    // Another course is a new request, not the approved one again
                    ...(courseId === draft.courseId
                      ? {}
                      : { replacingId: undefined }),
                  });
                  goTo('when');
                }}
              />
            )}
            {draft.step === 'when' && (
              <WhenStep
                day={draft.day}
                date={draft.date}
                window={draft.window}
                onChange={(patch) => update({ ...patch, ...NO_CHOICE })}
                onBack={() => goTo('course')}
                onNext={() => goTo('tutors')}
              />
            )}
            {draft.step === 'tutors' && (
              <TutorsStep
                course={course}
                tutors={listedTutors}
                loading={tutorsQuery.isLoading}
                failed={tutorsQuery.isError}
                signedIn={!!currentUser}
                range={range}
                window={hours}
                examBoardId={draft.examBoardId}
                startTime={draft.startTime}
                onPickTutor={(tutorId) => {
                  update({ ...NO_CHOICE, tutorId, dispatch: 'direct' });
                  goTo('slot');
                }}
                onPickSlot={(tutorId, slot) => {
                  update({
                    tutorId,
                    slot,
                    dispatch: 'direct',
                    startTime: slot.start_time,
                  });
                  goTo('confirm');
                }}
                onPickMatch={(dispatch, startTime) => {
                  update({ ...NO_CHOICE, dispatch, startTime });
                  goTo('confirm');
                }}
                onAskTime={(tutorId, startTime) => {
                  update({
                    ...NO_CHOICE,
                    tutorId,
                    dispatch: 'direct',
                    startTime,
                  });
                  goTo('confirm');
                }}
                pastLimit={outOfTrials}
                busy={busy}
                onBack={() => goTo('when')}
              />
            )}
            {draft.step === 'slot' && (
              <SlotStep
                tutor={tutor}
                loading={tutorsQuery.isLoading}
                slot={draft.slot}
                busy={busy}
                onPick={(slot) =>
                  update({
                    slot,
                    dispatch: 'direct',
                    startTime: slot.start_time,
                  })
                }
                onBack={() => goTo('tutors')}
                onNext={() => goTo('confirm')}
              />
            )}
            {draft.step === 'confirm' && (
              <ConfirmStep
                course={course}
                examBoard={board}
                dispatch={draft.dispatch}
                tutor={tutor}
                startTime={draft.startTime}
                onCalendar={!!draft.slot}
                loading={
                  coursesQuery.isLoading ||
                  (draft.dispatch === 'direct' && tutorsQuery.isLoading)
                }
                note={draft.note}
                onNote={(note) => update({ note })}
                guardianPhone={
                  draft.guardianPhone ||
                  (isParent ? (currentUser?.phone_number ?? '') : '')
                }
                onGuardianPhone={(guardianPhone) => update({ guardianPhone })}
                exception={pastLimit}
                exceptionReason={draft.exceptionReason ?? ''}
                onExceptionReason={(exceptionReason) =>
                  update({ exceptionReason })
                }
                replacingId={draft.replacingId}
                signedIn={!!currentUser}
                childId={isParent ? draft.childId : undefined}
                needsChild={isParent}
                // A slot was picked on the slot step; a time asked for, on the tutors step
                onBack={() => goTo(draft.slot ? 'slot' : 'tutors')}
                onSent={(request) => {
                  clearDraft();
                  // The next trial in this tab is a new start
                  resetFunnelOnce('trial');
                  setSent(request);
                }}
              />
            )}
          </section>
        </div>
      </div>
    </div>
  );
};

export default TrialPage;
