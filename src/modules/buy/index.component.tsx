import { FC, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Alert } from '@mui/material';
import {
  EventRepeatRounded,
  FamilyRestroomRounded,
  HourglassBottomRounded,
  MenuBookRounded,
  PeopleAltRounded,
  ScheduleRounded,
  ShoppingBasketRounded,
} from '@mui/icons-material';

import { asksExamBoard, curriculumName } from '../trial/steps/course-map';
import { useAppSelector } from '../../redux/store';
import { get } from '../../assets/utils/api';
import { selectCurrentUser } from '../../redux/user/user.selectors';
import { useRtlClass } from '../../assets/utils/utils';
import { useFamily } from '../../hooks/useFamily';
import type { RenewalOption } from '../../hooks/usePayments';
import { wasPrice } from '../payments/was-price';
import { useTrialCourses } from '../../hooks/useTrial';
import { usePurchaseTutors, type TutorSearch } from '../../hooks/usePurchases';
import { trackEvent } from '../../lib/analytics';
import { trackFunnel } from '../../lib/funnel';
import { formatMoney } from '../../lib/money';
import { isFromApp } from '../../lib/from-app';
import {
  scheduleIsEmpty,
  scheduleSummary,
  type ScheduleWindow,
} from '../../lib/weekly-schedule';
import OpenPaymentBanner from '../payments/open-payment-banner.component';
import {
  DEFAULT_HOURS,
  runningPackageFor,
  openDraftAfterCheckout,
  sameFieldLine,
  takenReason,
  draftFrom,
  loadDraft,
  reconcileTimes,
  reopenLineTimes,
  withHours,
  withLine,
  saveDraft,
  stepsFor,
  timesRequired,
  type BasketLine,
  type BuyDraft,
  type Step,
  type TutorChoice,
} from './buy.types';
import BuyGuard from './buy-guard.component';
import BuyRail from './buy-rail.component';
import AlreadyLearningNotice from './already-learning-notice.component';
import WhoStep from './steps/who-step.component';
import CourseStep from '../trial/steps/course-step.component';
import WhenStep from './steps/when-step.component';
import TutorsStep from './steps/tutors-step.component';
import TimesStep from './steps/times-step.component';
import { pickedTimesLabel, type TutorOpening } from './pick-times';
import HoursStep from './steps/hours-step.component';
import BasketStep from './steps/basket-step.component';

import '../trial/trial.styles.scss';
// The size cards and price summary are shared with the renew dialog
import '../payments/payments.styles.scss';
import './buy.styles.scss';

const ICONS: Record<Step, JSX.Element> = {
  who: <FamilyRestroomRounded />,
  what: <MenuBookRounded />,
  when: <EventRepeatRounded />,
  tutors: <PeopleAltRounded />,
  times: <ScheduleRounded />,
  hours: <HourglassBottomRounded />,
  basket: <ShoppingBasketRounded />,
};

/**
 * The buy wizard: who the course is for, which course, the weekly times,
 * who teaches (a ranked list, the tutors the child trialed with, or Nafham
 * matching one), how many hours, then the basket and one payment. The
 * draft is kept per payer for a week and survives the trip to Nomod: it is
 * only emptied once its payment went through, so a cancelled or declined
 * payment comes back to the same basket.
 */
const BuyPage: FC = () => {
  const { t, i18n } = useTranslation();
  const rtlClass = useRtlClass();
  const locale = `${i18n.language}-u-nu-latn`;
  const currentUser = useAppSelector(selectCurrentUser);
  const isParent = currentUser?.type === 'Parent';
  const isAdult = currentUser?.type === 'Student' && !currentUser.family_id;
  const navigate = useNavigate();
  // The profile's country, when the API sends one; the family's wins for a parent
  const payerCountry = (currentUser as { country_code?: string | null } | null)
    ?.country_code;
  const userId = currentUser?.id ?? 0;
  const [params, setParams] = useSearchParams();
  const initial = useRef(draftFrom(loadDraft(userId), isParent, params));
  const [draft, setDraft] = useState<BuyDraft>(initial.current.draft);
  const steps = stepsFor(isParent);

  // The link's picks are in the draft now; keep the address clean
  useEffect(() => {
    if ([...params.keys()].length) setParams({}, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    saveDraft(userId, draft);
  }, [draft, userId]);

  // The funnel: the flow was opened, and each step as it is reached
  useEffect(() => {
    trackFunnel('buy_started', {
      parent: isParent,
      from_link: initial.current.preferredTutorId !== undefined,
      lines: initial.current.draft.basket.length,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    trackFunnel('buy_step_viewed', { step: draft.step });
  }, [draft.step]);

  // A basket that went to pay and never came back through the payment page
  // (the tab was closed): one look at how that payment ended
  const checkoutSlug = initial.current.draft.checkoutSlug;
  useEffect(() => {
    if (!checkoutSlug) return undefined;
    let stale = false;
    get(`/payments/${checkoutSlug}`)
      .then((response) => {
        const status = (response.data?.data as { status?: string } | undefined)
          ?.status;
        if (stale || !status) return;
        setDraft((prev) =>
          prev.checkoutSlug === checkoutSlug
            ? openDraftAfterCheckout(prev, status, isParent)
            : prev,
        );
      })
      .catch(() => undefined);
    return () => {
      stale = true;
    };
  }, [checkoutSlug]);

  // Picked times go with their tutor and range: changing either drops them
  const update = (patch: Partial<BuyDraft>) =>
    setDraft((prev) => reconcileTimes(prev, { ...prev, ...patch }));
  const goTo = (step: Step) => {
    update({ step });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const family = useFamily(isParent);
  const child = family.data?.children.find((c) => c.id === draft.childId);
  const studentId = isParent ? draft.childId : currentUser?.id;
  const studentName = isParent
    ? (child?.first_name ?? '')
    : (currentUser?.first_name ?? '');

  const coursesQuery = useTrialCourses();

  // A link naming a course the catalog does not offer (or one removed since
  // the draft was saved) drops back to the course step rather than stalling
  useEffect(() => {
    if (!coursesQuery.data || draft.courseId === undefined) return;
    if (coursesQuery.data.some((item) => item.id === draft.courseId)) return;
    setDraft((prev) => ({
      ...prev,
      courseId: undefined,
      examBoardId: undefined,
      choice: undefined,
      times: undefined,
      step: ['when', 'tutors', 'times', 'hours'].includes(prev.step)
        ? 'what'
        : prev.step,
    }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [coursesQuery.data, draft.courseId]);
  const course = coursesQuery.data?.find((item) => item.id === draft.courseId);

  // A link past the course step (a package's "Choose another tutor") may
  // name no exam board where the course needs one: the only board is
  // taken, else the course step asks for it, as the price needs one
  const boards =
    course && asksExamBoard(curriculumName(course.curriculum.name))
      ? course.exam_boards
      : [];
  const boardMissing =
    boards.length > 0 && !boards.some((b) => b.id === draft.examBoardId);
  useEffect(() => {
    if (!boardMissing) return;
    setDraft((prev) =>
      boards.length === 1
        ? { ...prev, examBoardId: boards[0].id }
        : {
            ...prev,
            examBoardId: undefined,
            choice: undefined,
            times: undefined,
            step: ['when', 'tutors', 'times', 'hours'].includes(prev.step)
              ? 'what'
              : prev.step,
          },
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [boardMissing]);

  // The size ticked on the hours step, shown in the rail before it is added
  const [pickedHours, setPickedHours] = useState<number>();
  const railHours =
    (draft.step === 'hours' ? pickedHours : undefined) ?? draft.hours;

  // The course the picks on the course step resolve to, before Continue, so
  // a subject the child already learns is flagged right there
  const [resolvedCourseId, setResolvedCourseId] = useState<number>();
  const [resolvedBoardId, setResolvedBoardId] = useState<number>();
  // The child already has this field in the basket: the course step says so
  // and does not go on
  const [fieldTaken, setFieldTaken] = useState<string>();
  const onResolve = useCallback((id: number | undefined, boardId?: number) => {
    setResolvedCourseId(id);
    setResolvedBoardId(boardId);
    setFieldTaken(undefined);
  }, []);
  const resolvedCourse = coursesQuery.data?.find(
    (item) => item.id === resolvedCourseId,
  );
  const alreadyLearning = useMemo(
    () =>
      resolvedCourse && child
        ? (runningPackageFor(
            child.packages,
            resolvedCourse.full_course_name,
            resolvedBoardId,
          ) ?? null)
        : null,
    [resolvedCourse, resolvedBoardId, child],
  );
  const board = course?.exam_boards.find((b) => b.id === draft.examBoardId);
  // New-package lines for a course the child has started since they were
  // added: paying them would be refused, so the basket says so
  const runningFor = useMemo(() => {
    const found: Record<string, string> = {};
    for (const line of draft.basket) {
      if (line.choice.kind === 'renewal') continue;
      const pkg = runningPackageFor(
        family.data?.children.find((c) => c.id === line.studentId)?.packages,
        line.courseName,
        line.examBoardId,
      );
      if (pkg) found[line.key] = pkg.tutor_name;
    }
    return found;
  }, [draft.basket, family.data]);

  const search = useMemo<TutorSearch | null>(() => {
    if (!studentId || !course) return null;
    return {
      student_id: studentId,
      grade_subject_id: course.id,
      exam_board_id: draft.examBoardId,
      hours: draft.hours ?? DEFAULT_HOURS,
      days: draft.schedule.days,
      windows: draft.schedule.windows,
      lessons_per_week: draft.schedule.lessons_per_week,
      time_zone: draft.schedule.time_zone,
    };
  }, [studentId, course, draft.examBoardId, draft.hours, draft.schedule]);
  const stepIndex = steps.indexOf(draft.step);
  const tutorsQuery = usePurchaseTutors(
    stepIndex >= steps.indexOf('tutors') ? search : null,
  );

  useEffect(() => {
    if (!tutorsQuery.data || !course) return;
    trackEvent(
      'Purchase',
      'view_item_list',
      course.full_course_name,
      undefined,
      {
        item_list_id: `course-${course.id}`,
        items: tutorsQuery.data.tutors.length,
      },
    );
  }, [tutorsQuery.data, course]);

  const pricing = draft.pricing ??
    (tutorsQuery.data && {
      currency: tutorsQuery.data.currency,
      vatApplies: tutorsQuery.data.vat_applies,
      vatRatePercent: 5,
    }) ?? { currency: 'AED', vatApplies: false, vatRatePercent: 5 };

  if (!currentUser || (!isParent && !isAdult)) {
    return <BuyGuard child={currentUser?.type === 'Student'} />;
  }

  const windowLabel = (w: ScheduleWindow) => t(`BUY.WHEN.${w.toUpperCase()}`);
  const lessonsLabel = (n: number) => t('BUY.WHEN.LESSONS_COUNT', { count: n });
  const choiceLabel = (choice?: TutorChoice) =>
    !choice
      ? undefined
      : choice.kind === 'match'
        ? t('BUY.TUTORS.MATCH_TITLE')
        : choice.tutorName;

  const chosenTutor =
    draft.choice?.kind === 'tutor'
      ? tutorsQuery.data?.tutors.find(
          (tutor) =>
            draft.choice?.kind === 'tutor' && tutor.id === draft.choice.tutorId,
        )
      : undefined;
  const timesLabel = () => {
    if (draft.choice?.kind === 'match') return t('BUY.TIMES.BY_NAFHAM');
    if (!draft.times?.length) return undefined;
    return pickedTimesLabel(draft.times, locale);
  };

  const labels: Record<Step, string> = {
    who: t('BUY.STEPS.WHO'),
    what: t('BUY.STEPS.WHAT'),
    when: t('BUY.STEPS.WHEN'),
    tutors: t('BUY.STEPS.TUTORS'),
    times: t('BUY.STEPS.TIMES'),
    hours: t('BUY.STEPS.HOURS'),
    basket: t('BUY.STEPS.BASKET'),
  };
  const chosen: Record<Step, string | undefined> = {
    who: child ? `${child.first_name} ${child.last_name}`.trim() : undefined,
    what:
      course && `${course.full_course_name}${board ? ` · ${board.name}` : ''}`,
    when: scheduleIsEmpty(draft.schedule)
      ? undefined
      : scheduleSummary(draft.schedule, locale, {
          window: windowLabel,
          lessons: lessonsLabel,
        }),
    tutors: choiceLabel(draft.choice),
    times: timesLabel(),
    hours: railHours
      ? t('PAYMENTS.RENEW.HOURS', { count: railHours })
      : undefined,
    basket:
      draft.basket.length > 0
        ? t('BUY.BASKET.COUNT', { count: draft.basket.length })
        : undefined,
  };

  const addLine = (
    option: RenewalOption,
    quote: { currency: string; vatApplies: boolean; vatRatePercent: number },
    sizes: RenewalOption[],
    usualTimes?: TutorOpening[],
  ) => {
    if (!course || !studentId || !draft.choice) return;
    const line: BasketLine = {
      key: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      studentId,
      studentName,
      courseId: course.id,
      courseName:
        (draft.choice.kind === 'renewal' && draft.choice.courseName) ||
        course.full_course_name,
      examBoardId: draft.examBoardId,
      examBoardName: board?.name,
      choice: draft.choice,
      hours: option.hours,
      price: option.price,
      vat: option.vat,
      floorPrice: option.floor_price,
      schedule: draft.schedule,
      // A renewal carries on at its package's weekly times (17 Dec 2026)
      ...(draft.choice.kind === 'tutor' && draft.times?.length
        ? { times: draft.times }
        : draft.choice.kind === 'renewal' && usualTimes?.length
          ? { times: usualTimes }
          : {}),
      // struck through in the basket: the usual price while a promotion
      // runs, else the list price, as on the hours step (18 Dec 2026)
      ...(wasPrice(option) ? { listPrice: wasPrice(option)?.was } : {}),
      sizes: sizes.map((size) => ({
        hours: size.hours,
        price: size.price,
        listPrice: wasPrice(size)?.was ?? size.price,
        vat: size.vat,
        floorPrice: size.floor_price,
      })),
    };
    trackFunnel('buy_line_added', {
      kind: draft.choice.kind,
      hours: option.hours,
      lines: draft.basket.length + 1,
    });
    trackEvent(
      'Purchase',
      'add_to_cart',
      course.full_course_name,
      option.price,
      {
        currency: quote.currency,
        hours: option.hours,
        kind: draft.choice.kind,
      },
    );
    update({
      basket: withLine(draft.basket, line, draft.editingKey),
      editingKey: line.key,
      hours: option.hours,
      pricing: quote,
    });
    goTo('basket');
  };

  return (
    <div className={`trial buy ${rtlClass}`}>
      <div className="trial__container container">
        <header className="trial__header">
          <span className="trial__eyebrow">{t('BUY.EYEBROW')}</span>
          <h1 className="trial__title">{t('BUY.TITLE')}</h1>
          <p className="trial__subtitle">{t('BUY.SUBTITLE')}</p>
        </header>

        <OpenPaymentBanner />
        {/* Opened from the app: only one-to-one lessons are sold here */}
        {isFromApp() && (
          <Alert severity="info" sx={{ mb: 2 }}>
            {t('PAYMENTS.GROUP_COURSE_SUPPORT')}
          </Alert>
        )}

        <div className="trial__layout">
          <BuyRail
            steps={steps}
            stepIndex={stepIndex}
            icons={ICONS}
            labels={labels}
            chosen={chosen}
            basketCount={draft.basket.length}
            basketAmount={formatMoney(
              draft.basket.reduce((sum, line) => sum + line.price, 0),
              pricing.currency,
              i18n.language,
            )}
            onGo={goTo}
          />

          <section className="trial__card" key={draft.step}>
            <div className="trial__step-head">
              <span className="trial__step-icon">{ICONS[draft.step]}</span>
              <span className="trial__step-count">
                {t('BUY.STEP_COUNT', {
                  step: stepIndex + 1,
                  count: steps.length,
                })}
              </span>
            </div>

            {draft.step === 'who' && (
              <WhoStep
                childId={draft.childId}
                onNext={(childId) => {
                  update({
                    childId,
                    choice:
                      childId === draft.childId ? draft.choice : undefined,
                  });
                  goTo('what');
                }}
              />
            )}
            {draft.step === 'what' && (
              <CourseStep
                key={coursesQuery.data ? 'ready' : 'loading'}
                courses={coursesQuery.data}
                loading={coursesQuery.isLoading}
                courseId={draft.courseId}
                examBoardId={draft.examBoardId}
                title={t('BUY.WHAT.TITLE', { name: studentName })}
                onResolve={onResolve}
                notice={
                  fieldTaken ? (
                    <Alert severity="error" className="buy-already">
                      {fieldTaken}
                    </Alert>
                  ) : (
                    alreadyLearning && (
                      <AlreadyLearningNotice
                        studentName={studentName}
                        pkg={alreadyLearning}
                      />
                    )
                  )
                }
                nextLabel={
                  alreadyLearning && !fieldTaken
                    ? t(
                        alreadyLearning.needs_new_times
                          ? 'BUY.WHAT.RENEW_NEW_TIMES'
                          : 'BUY.WHAT.RENEW',
                        { tutor: alreadyLearning.tutor_name },
                      )
                    : undefined
                }
                onNext={(courseId, examBoardId) => {
                  // The child already has this field running: the only way
                  // on is renewing that package (17 Dec 2026)
                  if (alreadyLearning) {
                    // The tutor filled the old times: new times are picked
                    // in the package's own renewal, which the basket cannot
                    // do (checkout refuses it without them)
                    if (alreadyLearning.needs_new_times) {
                      navigate(
                        `${isParent ? '/family' : '/my_packages'}?renew=${alreadyLearning.id}`,
                      );
                      return;
                    }
                    update({
                      courseId,
                      // kept: a course with several boards would otherwise
                      // send the family back to the course step
                      examBoardId,
                      choice: {
                        kind: 'renewal',
                        packageId: alreadyLearning.id,
                        tutorName: alreadyLearning.tutor_name,
                        courseName: alreadyLearning.course_name,
                      },
                    });
                    goTo('hours');
                    return;
                  }
                  const picked = coursesQuery.data?.find(
                    (item) => item.id === courseId,
                  );
                  const twice =
                    picked && studentId
                      ? sameFieldLine(draft.basket, coursesQuery.data ?? [], {
                          studentId,
                          course: picked,
                          boardId: examBoardId,
                          editingKey: draft.editingKey,
                        })
                      : undefined;
                  if (twice) {
                    setFieldTaken(
                      t('BUY.WHAT.IN_BASKET', {
                        name: studentName,
                        course: twice.courseName,
                      }),
                    );
                    return;
                  }
                  const same =
                    courseId === draft.courseId &&
                    examBoardId === draft.examBoardId;
                  update({
                    courseId,
                    examBoardId,
                    choice: same ? draft.choice : undefined,
                  });
                  goTo('when');
                }}
              />
            )}
            {draft.step === 'when' && (
              <WhenStep
                schedule={draft.schedule}
                onChange={(schedule) => update({ schedule })}
                onBack={() => goTo('what')}
                onNext={() => goTo('tutors')}
              />
            )}
            {draft.step === 'tutors' && (
              <TutorsStep
                result={tutorsQuery.data}
                loading={tutorsQuery.isLoading || coursesQuery.isLoading}
                failed={tutorsQuery.isError}
                schedule={draft.schedule}
                preferredTutorId={initial.current.preferredTutorId}
                onChoose={(choice) => {
                  trackEvent(
                    'Purchase',
                    'select_item',
                    choiceLabel(choice),
                    undefined,
                    {
                      kind: choice.kind,
                    },
                  );
                  update({ choice });
                  goTo(choice.kind === 'tutor' ? 'times' : 'hours');
                }}
                onAddTimes={() => goTo('when')}
                onBack={() => goTo('when')}
              />
            )}
            {draft.step === 'times' && (
              <TimesStep
                choiceKind={draft.choice?.kind}
                loading={tutorsQuery.isLoading}
                tutor={chosenTutor}
                required={timesRequired(draft.schedule)}
                picked={draft.times ?? []}
                onChange={(times) => update({ times })}
                takenText={(opening) => {
                  const reason = takenReason(opening, {
                    studentId,
                    tutorId:
                      draft.choice?.kind === 'tutor'
                        ? draft.choice.tutorId
                        : undefined,
                    basket: draft.basket,
                    editingKey: draft.editingKey,
                  });
                  if (!reason) return null;
                  return reason.kind === 'lesson'
                    ? t('BUY.TIMES.TAKEN_LESSON', {
                        name: studentName,
                        what: reason.what,
                      })
                    : t('BUY.TIMES.TAKEN_BASKET', {
                        course: reason.course,
                        name: reason.child,
                      });
                }}
                onChangeRange={() => goTo('when')}
                onBack={() => goTo('tutors')}
                onNext={() => goTo('hours')}
              />
            )}
            {draft.step === 'hours' && studentId && course && draft.choice && (
              <HoursStep
                studentId={studentId}
                courseId={course.id}
                examBoardId={draft.examBoardId}
                choice={draft.choice}
                lessonsPerWeek={draft.schedule.lessons_per_week}
                hours={draft.hours}
                onPick={setPickedHours}
                onAdd={addLine}
                onBack={() =>
                  goTo(draft.choice?.kind === 'tutor' ? 'times' : 'tutors')
                }
              />
            )}
            {draft.step === 'basket' && (
              <BasketStep
                lines={draft.basket}
                currency={pricing.currency}
                vatApplies={pricing.vatApplies}
                vatRatePercent={pricing.vatRatePercent}
                termsPending={
                  isParent && !!family.data && !family.data.terms.accepted
                }
                countryMissing={
                  isParent
                    ? !!family.data &&
                      !family.data.country_code &&
                      !payerCountry
                    : !payerCountry
                }
                runningFor={runningFor}
                onRemove={(key) =>
                  update({
                    basket: draft.basket.filter((line) => line.key !== key),
                    ...(draft.editingKey === key
                      ? { editingKey: undefined }
                      : {}),
                  })
                }
                onChangeHours={(key, hours) =>
                  update({
                    basket: draft.basket.map((line) =>
                      line.key === key ? withHours(line, hours) : line,
                    ),
                    ...(draft.editingKey === key ? { hours } : {}),
                  })
                }
                onPickTimesAgain={(key) => {
                  setDraft((prev) => reopenLineTimes(prev, key, isParent));
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                onAddAnother={() => {
                  update({
                    courseId: undefined,
                    examBoardId: undefined,
                    choice: undefined,
                    editingKey: undefined,
                  });
                  goTo(isParent ? 'who' : 'what');
                }}
                onBack={() => goTo(draft.choice ? 'hours' : 'tutors')}
                onCheckout={(slug) => {
                  // Saved now: the page leaves for Nomod before an effect runs
                  const next = { ...draft, checkoutSlug: slug };
                  saveDraft(userId, next);
                  setDraft(next);
                }}
              />
            )}
          </section>
        </div>
      </div>
    </div>
  );
};

export default BuyPage;
