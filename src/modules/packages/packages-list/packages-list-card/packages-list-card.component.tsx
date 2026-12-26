import { FC, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Avatar, Button, Dialog } from '@mui/material';
import {
  AssignmentRounded,
  AutorenewRounded,
  EditCalendarRounded,
  FolderOpenRounded,
  EventRepeatRounded,
  Group,
  PauseCircleOutlineRounded,
  Person,
  Star,
  WarningAmberRounded,
} from '@mui/icons-material';
import FreezePackageModal from '../../../../modals/freeze-package-modal/freeze-package-modal.component';
import ScheduleChangeModal from '../../../../modals/schedule-change-modal/schedule-change-modal.component';
import SetWeeklyTimesModal from '../../../../modals/set-weekly-times-modal/set-weekly-times-modal.component';
import NoRoomNotice from './no-room-notice.component';
import CourseFilesDialog, {
  type CourseFilesTab,
} from '../../course-files/course-files-dialog.component';
import { usualTimesLabel } from '../../../../lib/usual-times';
import { renewalHoldDays } from '../../../../lib/renewal-hold';
import { formatInstant } from '../../../../lib/format-instant';
import {
  childHeaders,
  useCancelFreeze,
  useEndFreeze,
} from '../../../../hooks/useFreezes';
import { weeklyPatternLabel } from '../../../../hooks/useScheduleChanges';
import { parseISO, format } from 'date-fns';
import { arSA } from 'date-fns/locale/ar-SA';
import { enUS } from 'date-fns/locale/en-US';
import { useAppSelector } from '../../../../redux/store';
import { selectCurrentUser } from '../../../../redux/user/user.selectors';
import { subjectName } from '../../../dashboard/dashboard.utils';
import type { Package } from '../../../../assets/types';
import {
  hoursAccounted,
  hoursCharged,
  hoursLeft as hoursLeftOf,
  hoursLeftShare,
} from '../../../../lib/package-hours';

import { usePackageWeeklyOpenings } from '../../../../hooks/useScheduleChanges';
import { openingsState } from '../../../../lib/no-room';
import './packages-list-card.styles.scss';

interface PackageListCardProps {
  packageData: Package;
  /** A parent's list: the child's colour, as on the calendar */
  color?: string;
  /**
   * Who renews this package: the viewer ('renew' opens the checkout), or
   * the family's parent ('ask_parent', for a child with their own login)
   */
  renewal?: 'renew' | 'ask_parent';
  onRenew?: (pkg: Package) => void;
  /** On the student's own page their name is already the title */
  hidePerson?: boolean;
}

const LOCALES = { ar: arSA, en: enUS };
const LOW_HOURS = 2;

/** Hours left as a ring, with the figure in the middle */
const Ring: FC<{ value: number; label: string }> = ({ value, label }) => {
  const radius = 26;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.min(1, Math.max(0, value));
  return (
    <span className="pk-ring" aria-hidden="true">
      <svg viewBox="0 0 64 64">
        <circle className="pk-ring__track" cx="32" cy="32" r={radius} />
        <circle
          className="pk-ring__value"
          cx="32"
          cy="32"
          r={radius}
          strokeDasharray={circumference}
          strokeDashoffset={circumference * (1 - clamped)}
        />
      </svg>
      <span className="pk-ring__label">{label}</span>
    </span>
  );
};

/**
 * One package: the course and the hours left up top, the person it is with,
 * the hours as a bar (used, booked, free), then what was paid and when.
 */
const PackageListCard: FC<PackageListCardProps> = ({
  packageData,
  color,
  renewal,
  onRenew,
  hidePerson = false,
}) => {
  const { t, i18n } = useTranslation();
  const currentUser = useAppSelector(selectCurrentUser);
  const locale = LOCALES[i18n.language as 'en' | 'ar'] ?? enUS;
  const isTutor = currentUser?.id === packageData.tutor.id;
  const person = isTutor ? packageData.student : packageData.tutor;
  // The course's shared files and homework, opened on one of its tabs
  const [filesTab, setFilesTab] = useState<CourseFilesTab | null>(null);

  const typeLabel =
    packageData.package_type === 'group_course'
      ? t('MYPACKAGES.CARD.GROUP_COURSE')
      : packageData.package_type === 'trial_session'
        ? t('MYPACKAGES.CARD.TRIAL_SESSION')
        : t('MYPACKAGES.CARD.PRIVATE_SESSION');

  const paymentMethodLabel = useMemo(() => {
    const method = packageData.payment_method;
    const map: Record<string, string> = {
      cash: t('MYPACKAGES.CARD.PAYMENT_METHODS.CASH'),
      credit_card: t('MYPACKAGES.CARD.PAYMENT_METHODS.CREDIT_CARD'),
      vodafone_cash: t('MYPACKAGES.CARD.PAYMENT_METHODS.VODAFONE_CASH'),
      bank_transfer: t('MYPACKAGES.CARD.PAYMENT_METHODS.BANK_TRANSFER'),
      fawry: t('MYPACKAGES.CARD.PAYMENT_METHODS.FAWRY'),
      western_union: t('MYPACKAGES.CARD.PAYMENT_METHODS.WESTERN_UNION'),
    };
    return (method && map[method]) || t('MYPACKAGES.CARD.OTHER');
  }, [packageData.payment_method, t]);

  const fullCourse = packageData.grade_subject?.full_course_name?.trim() || '';
  const remainingHours = packageData.remaining_hours ?? 0;
  const originalHours = packageData.original_hours ?? 0;
  // Older API responses carry only the balance: then everything not free is "used"
  const hours = packageData.hours ?? {
    bought: originalHours,
    moved_out: 0,
    used: Math.max(originalHours - remainingHours, 0),
    scheduled: 0,
    unscheduled: remainingHours,
    consistent: true,
  };
  // One rule on every page (lib/package-hours): left = booked + free to book.
  // The bar splits everything the hours went to, like the Admin's.
  const hoursLeft = hoursLeftOf(packageData);
  const accounted = hoursAccounted(packageData);
  const share = (value: number) =>
    accounted > 0 ? Math.min(100, Math.max(0, (value / accounted) * 100)) : 0;
  const purchases = packageData.purchases ?? [];
  const purchaseLabel = (kind: string) =>
    kind === 'top_up'
      ? t('MYPACKAGES.CARD.HISTORY.TOP_UP')
      : kind === 'moved_in'
        ? t('MYPACKAGES.CARD.HISTORY.MOVED_IN')
        : t('MYPACKAGES.CARD.HISTORY.BOUGHT');
  const day = (iso: string) => format(parseISO(iso), 'PP', { locale });
  const personName =
    `${person?.first_name ?? ''} ${person?.last_name ?? ''}`.trim();
  const exhausted = hoursLeft === 0;
  // After a hold or pause the tutor filled the usual times, hours left or
  // not; with no free weekly time at all, renewing with them is impossible
  const noRoomHere = !isTutor && !!packageData.no_room;
  const tutorOpenings = usePackageWeeklyOpenings(
    packageData.id,
    noRoomHere,
    true,
  );
  // Only an answer with no free time is full: a failed look keeps Renew
  // (the notice says it failed, with a retry). The notice runs this same
  // query, so it is one request.
  const tutorFull = noRoomHere && openingsState(tutorOpenings) === 'full';
  // Moved to another tutor: that package is the one renewed, never this one
  const replacedBy = isTutor ? null : packageData.replaced_by;
  const privateLessons = packageData.package_type === 'private_session';
  const usualTimes = packageData.usual_times ?? [];
  const firstTimesPending =
    packageData.pending_schedule_change?.kind === 'first_times';
  // Asked of the tutor, nothing booked yet (else a first lesson is booked
  // and only waits for the tutor to confirm it)
  const firstTimesAsked = !!packageData.pending_schedule_change?.asked;
  const timesWithSupport = !!packageData.weekly_times_with_support;
  const weeklyTimes = usualTimesLabel(
    usualTimes,
    `${i18n.language}-u-nu-latn`,
    (count) => t('MYSESSIONS.MAIN.CARD.MINUTES_COUNT', { count }),
  );
  // Every hour used and the last lesson done: the usual times are kept for
  // 14 days from that lesson while the family renews (decision R1)
  const renewalHold = packageData.renewal_hold;
  const heldTimes = renewalHold
    ? weeklyPatternLabel(
        renewalHold.pattern ?? [],
        `${i18n.language}-u-nu-latn`,
        (count) => t('MYSESSIONS.MAIN.CARD.MINUTES_COUNT', { count }),
      )
    : '';

  // No weekly times yet: picking them comes first, so the button for it takes
  // the place of Materials and Homework until they are sent (26 Dec 2026)
  const canSet =
    !exhausted &&
    privateLessons &&
    canSetWeeklyTimes(packageData, currentUser, isTutor);
  const [setting, setSetting] = useState(false);

  return (
    <article
      className={`pk-card${exhausted ? ' pk-card--done' : ''}`}
      style={color ? ({ '--kid': color } as React.CSSProperties) : undefined}
    >
      <header className="pk-card__head">
        <div className="pk-card__course">
          <span className="pk-card__type">
            {packageData.package_type === 'group_course' ? (
              <Group />
            ) : (
              <Person />
            )}
            {typeLabel}
          </span>
          <h3 className="pk-card__title" dir="auto">
            {subjectName(fullCourse) || t('MYPACKAGES.CARD.NOT_AVAILABLE')}
          </h3>
          <p className="pk-card__full" dir="auto">
            {fullCourse}
          </p>
        </div>
        <div className="pk-card__left">
          <Ring
            value={hoursLeftShare(packageData)}
            label={t('MYPACKAGES.CARD.HOURS_SHORT', { hours: hoursLeft })}
          />
          <span className="pk-card__left-label">
            {t('MYPACKAGES.CARD.REMAINING_HOURS')}
          </span>
        </div>
      </header>

      {!hidePerson && (
        <div className="pk-card__person">
          {person?.type === 'Tutor' ? (
            <Link to={`/profile/${person.id}`} className="pk-card__avatar-link">
              <Avatar
                src={person.avatar ?? undefined}
                alt={personName}
                className="pk-card__avatar"
              >
                {personName[0]}
              </Avatar>
            </Link>
          ) : (
            <Avatar
              src={person?.avatar ?? undefined}
              alt={personName}
              className="pk-card__avatar"
            >
              {personName[0]}
            </Avatar>
          )}
          <div className="pk-card__who">
            <span className="pk-card__name">
              {personName || t('MYPACKAGES.CARD.NOT_AVAILABLE')}
            </span>
            <span className="pk-card__meta">
              {person?.type === 'Tutor' && !!person.average_rating && (
                <span className="pk-card__rating">
                  <Star /> {Number(person.average_rating).toFixed(1)}
                </span>
              )}
              {currentUser?.type === 'Parent' &&
                packageData.student?.first_name && (
                  <span className="pk-card__for">
                    {t('FAMILY.FOR', { name: packageData.student.first_name })}
                  </span>
                )}
            </span>
          </div>
        </div>
      )}

      <div
        className="pk-card__bar"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={accounted}
        aria-valuenow={hoursLeft}
        aria-label={t('MYPACKAGES.CARD.REMAINING_HOURS')}
      >
        <span
          className="pk-card__seg pk-card__seg--used"
          style={{ width: `${share(hours.used)}%` }}
        />
        <span
          className="pk-card__seg pk-card__seg--scheduled"
          style={{ width: `${share(hours.scheduled)}%` }}
        />
        <span
          className="pk-card__seg pk-card__seg--free"
          style={{ width: `${share(hours.unscheduled)}%` }}
        />
        {/* Late-change charges and refunds, so the bar adds up */}
        <span
          className="pk-card__seg pk-card__seg--other"
          style={{
            width: `${share((hours.charged ?? 0) + (hours.refunded ?? 0))}%`,
          }}
        />
      </div>
      <ul className="pk-card__legend">
        <li className="pk-card__legend-item pk-card__legend-item--used">
          <strong>{hours.used}</strong> {t('MYPACKAGES.CARD.LEGEND.USED')}
        </li>
        <li className="pk-card__legend-item pk-card__legend-item--scheduled">
          <strong>{hours.scheduled}</strong>{' '}
          {t('MYPACKAGES.CARD.LEGEND.SCHEDULED')}
        </li>
        <li className="pk-card__legend-item pk-card__legend-item--free">
          <strong>{hours.unscheduled}</strong>{' '}
          {t('MYPACKAGES.CARD.LEGEND.FREE')}
        </li>
        {hoursCharged(packageData) > 0 && (
          <li className="pk-card__legend-item">
            <strong>{hoursCharged(packageData)}</strong>{' '}
            {t('MYPACKAGES.CARD.LEGEND.CHARGED')}
          </li>
        )}
        {(hours.held ?? 0) > 0 && (
          <li className="pk-card__legend-item">
            <strong>{hours.held}</strong> {t('MYPACKAGES.CARD.LEGEND.HELD')}
          </li>
        )}
        {(hours.refunded ?? 0) > 0 && (
          <li className="pk-card__legend-item">
            <strong>{hours.refunded}</strong>{' '}
            {t('MYPACKAGES.CARD.LEGEND.REFUNDED')}
          </li>
        )}
        {hours.moved_out > 0 && (
          <li className="pk-card__legend-item">
            <strong>{hours.moved_out}</strong>{' '}
            {t('MYPACKAGES.CARD.LEGEND.MOVED_OUT')}
          </li>
        )}
      </ul>

      {/* The weekly times the lessons repeat at, in the viewer's time zone */}
      {privateLessons && !canSet && (usualTimes.length > 0 || !exhausted) && (
        <div className="pk-card__weekly">
          <EventRepeatRounded aria-hidden="true" />
          <div className="pk-card__weekly-text">
            <span className="pk-card__weekly-label">
              {t('MYPACKAGES.CARD.WEEKLY_TIMES.LABEL')}
            </span>
            {weeklyTimes ? (
              <strong className="pk-card__weekly-value">
                {t('MYPACKAGES.CARD.WEEKLY_TIMES.EVERY', {
                  times: weeklyTimes,
                })}
              </strong>
            ) : (
              <span className="pk-card__weekly-none">
                {firstTimesPending
                  ? t(
                      isTutor
                        ? 'MYPACKAGES.CARD.WEEKLY_TIMES.WAITING_YOU'
                        : firstTimesAsked
                          ? 'MYPACKAGES.CARD.WEEKLY_TIMES.ASKED_TUTOR'
                          : 'MYPACKAGES.CARD.WEEKLY_TIMES.WAITING_TUTOR',
                    )
                  : t(
                      timesWithSupport
                        ? 'MYPACKAGES.CARD.WEEKLY_TIMES.WITH_SUPPORT'
                        : 'MYPACKAGES.CARD.WEEKLY_TIMES.NONE',
                    )}
              </span>
            )}
          </div>
        </div>
      )}

      {canSet && (
        <section className="pk-card__set">
          <span className="pk-card__set-icon">
            <EditCalendarRounded aria-hidden="true" />
          </span>
          <div className="pk-card__set-text">
            <strong>{t('MYPACKAGES.CARD.WEEKLY_TIMES.NONE')}</strong>
            <span>
              {t('MYPACKAGES.CARD.WEEKLY_TIMES.SET_TEXT', { name: personName })}
            </span>
          </div>
          <Button
            fullWidth
            size="large"
            variant="contained"
            className="pk-card__set-button"
            onClick={() => setSetting(true)}
          >
            {t('SESSION_CHANGES.SET_TIMES.BUTTON')}
          </Button>
        </section>
      )}
      <Dialog
        maxWidth="md"
        fullWidth
        open={setting}
        onClose={() => setSetting(false)}
      >
        <SetWeeklyTimesModal
          packageData={packageData}
          handleClose={() => setSetting(false)}
        />
      </Dialog>

      {/* The course's shared files and its homework */}
      {!canSet && packageData.grade_subject?.id && (
        <div className="pk-card__tools">
          <Button
            variant="outlined"
            startIcon={<FolderOpenRounded />}
            onClick={() => setFilesTab('materials')}
          >
            {t('MYPACKAGES.FILES.MATERIALS')}
          </Button>
          <Button
            variant="outlined"
            startIcon={<AssignmentRounded />}
            onClick={() => setFilesTab('homework')}
          >
            {t('MYPACKAGES.FILES.HOMEWORK')}
          </Button>
        </div>
      )}
      {filesTab && (
        <CourseFilesDialog
          packageData={packageData}
          isTutor={isTutor}
          initialTab={filesTab}
          onClose={() => setFilesTab(null)}
        />
      )}

      <dl className="pk-card__facts">
        <div>
          <dt>{t('MYPACKAGES.CARD.BOUGHT_HOURS')}</dt>
          <dd>{t('PAYMENTS.RENEW.HOURS', { count: Number(hours.bought) })}</dd>
        </div>
        {!isTutor && (
          <div>
            <dt>{t('MYPACKAGES.CARD.AMOUNT_PAID')}</dt>
            <dd>
              {packageData.amount_paid_total ?? packageData.amount_paid ?? 0}{' '}
              {packageData.amount_paid_currency || ''}
              <span className="pk-card__facts-sub">{paymentMethodLabel}</span>
            </dd>
          </div>
        )}
        <div>
          <dt>{t('MYPACKAGES.CARD.CREATED_DATE')}</dt>
          <dd>{day(packageData.created_at)}</dd>
        </div>
        <div>
          <dt>{t('MYPACKAGES.CARD.UPDATED_DATE')}</dt>
          <dd>{day(packageData.last_activity_at ?? packageData.updated_at)}</dd>
        </div>
      </dl>

      {purchases.length > 1 && (
        <ul className="pk-card__history">
          {purchases.map((entry, index) => (
            <li key={index}>
              {purchaseLabel(entry.kind)}{' '}
              {t('PAYMENTS.RENEW.HOURS', { count: Number(entry.hours) })}
              {entry.kind === 'moved_in' && entry.tutor_name
                ? ` (${entry.tutor_name})`
                : ''}{' '}
              · {day(entry.at)}
            </li>
          ))}
        </ul>
      )}

      {!isTutor && renewalHold && !renewalHold.renewed_at && (
        <div className="pk-card__hold" role="status">
          <EventRepeatRounded fontSize="inherit" />
          <span>
            <strong>
              {t('PAYMENTS.RENEW.HOLD_TITLE', {
                count: renewalHoldDays(renewalHold),
                date: format(parseISO(renewalHold.expires_at), 'PPp', {
                  locale,
                }),
              })}
            </strong>
            {heldTimes && (
              <span className="pk-card__hold-note">
                {t('PAYMENTS.RENEW.HOLD_NOTE', {
                  times: heldTimes,
                  tutor: personName,
                })}
              </span>
            )}
          </span>
        </div>
      )}

      {/* After a hold, the tutor has filled the usual times: tutors free then */}
      {!isTutor && packageData.no_room && (
        <NoRoomNotice
          packageData={packageData}
          summary={packageData.no_room}
          renewal={renewal}
        />
      )}

      {!isTutor && renewal && replacedBy && (
        <footer className="pk-card__actions">
          <p className="pk-card__ask">
            {t('PAYMENTS.RENEW.REPLACED', {
              tutor: replacedBy.tutor_name ?? '',
            })}
          </p>
        </footer>
      )}

      {!isTutor && renewal && !tutorFull && !replacedBy && (
        <footer className="pk-card__actions">
          {hoursLeft <= LOW_HOURS && (
            <span className="pk-card__low">
              <WarningAmberRounded fontSize="inherit" />
              {t('PAYMENTS.RENEW.LOW', { count: hoursLeft })}
            </span>
          )}
          {renewal === 'renew' ? (
            <Button
              fullWidth
              size="large"
              variant={canSet ? 'outlined' : 'contained'}
              className={`pk-card__renew${canSet ? ' pk-card__renew--quiet' : ''}`}
              startIcon={<AutorenewRounded />}
              onClick={() => onRenew?.(packageData)}
            >
              {t('PAYMENTS.RENEW.BUTTON_LONG')}
            </Button>
          ) : (
            <p className="pk-card__ask">
              {t('PAYMENTS.RENEW.ASK_PARENT_SHORT')}
            </p>
          )}
        </footer>
      )}

      {/* Pausing the lessons and changing the weekly times, while the course runs */}
      {!exhausted && packageData.package_type === 'private_session' && (
        <PackageChanges packageData={packageData} isTutor={isTutor} />
      )}
    </article>
  );
};

/**
 * No weekly times yet: the family picks the first ones (sent to the tutor),
 * instead of proposing a change. Not after a hold the tutor filled the
 * times of (no-room): that notice offers new times itself.
 */
const canSetWeeklyTimes = (
  pkg: Package,
  viewer: { type?: string } | null | undefined,
  isTutor: boolean,
) =>
  !isTutor &&
  (viewer?.type === 'Parent' || viewer?.type === 'Student') &&
  !!pkg.can_set_weekly_times &&
  !pkg.pending_schedule_change &&
  // Paused: the lessons come back by themselves, and the server refuses new times
  !pkg.freeze &&
  !pkg.no_room;

/**
 * The family pauses the package (or ends a pause early, or calls one off
 * before it starts) and proposes new weekly times; the tutor answers them on
 * Requests and never starts a change (24 Dec 2026). A pause or an open
 * proposal shows as a strip with where it stands.
 */
const PackageChanges: FC<{ packageData: Package; isTutor: boolean }> = ({
  packageData,
  isTutor,
}) => {
  const { t, i18n } = useTranslation();
  const currentUser = useAppSelector(selectCurrentUser);
  const locale = `${i18n.language}-u-nu-latn`;
  const [modal, setModal] = useState<'freeze' | 'weekly' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const endFreeze = useEndFreeze();
  const cancelFreeze = useCancelFreeze();
  const asChild = childHeaders(currentUser?.type, packageData.student?.id);
  const freeze = packageData.freeze;
  // Times inside the pause given to another student meanwhile: they stay
  // if the family comes back early, which is said before confirming
  const lentTimes = freeze?.lent_times ?? [];
  const [confirmEnd, setConfirmEnd] = useState(false);
  const change = packageData.pending_schedule_change;
  // A child with their own login does not pause; the parent does
  const family =
    currentUser?.type === 'Parent' || currentUser?.type === 'Student';
  // The tutor filled the times after a hold (no-room): the notice above
  // offers picking new times with them, or says they are full, so neither
  // weekly-times button shows here
  const noRoom = !isTutor && !!packageData.no_room;
  const canSet = canSetWeeklyTimes(packageData, currentUser, isTutor);
  const minutes = (count: number) =>
    t('MYSESSIONS.MAIN.CARD.MINUTES_COUNT', { count });
  // yyyy-mm-dd as the reader's calendar writes it, e.g. "Wed, Nov 11"
  const shortDay = (iso: string) =>
    new Date(`${iso}T00:00:00`).toLocaleDateString(locale, {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
    });

  const run = async (action: () => Promise<unknown>) => {
    setError(null);
    try {
      await action();
    } catch {
      setError(t('SESSION_CHANGES.FREEZE.ERROR'));
    }
  };

  // The usual weekly time (F2) is the card's Weekly times block above, which
  // also covers none yet and waiting for the tutor

  return (
    <div className="pk-card__changes">
      {freeze && (
        <div className={`pk-card__strip pk-card__strip--${freeze.status}`}>
          <PauseCircleOutlineRounded aria-hidden="true" />
          <div className="pk-card__strip-text">
            <strong>
              {t(
                `SESSION_CHANGES.FREEZE.STRIP.${freeze.status.toUpperCase()}`,
                {
                  from: shortDay(freeze.starts_on),
                  to: shortDay(freeze.ends_on),
                  resume: shortDay(freeze.resumes_on),
                },
              )}
            </strong>
            {(freeze.hold_mode === 'kept' ||
              freeze.hold_mode === 'released') && (
              <span className="pk-card__strip-note">
                {t(
                  freeze.hold_mode === 'kept'
                    ? 'SESSION_CHANGES.FREEZE.STRIP_KEPT'
                    : 'SESSION_CHANGES.FREEZE.STRIP_RELEASED',
                )}
              </span>
            )}
            {!isTutor && family && (
              <span className="pk-card__strip-actions">
                {freeze.status === 'active' && !confirmEnd && (
                  <Button
                    size="small"
                    variant="text"
                    disabled={endFreeze.isPending}
                    onClick={() =>
                      lentTimes.length
                        ? setConfirmEnd(true)
                        : run(() =>
                            endFreeze.mutateAsync({
                              freezeId: freeze.id,
                              headers: asChild,
                            }),
                          )
                    }
                  >
                    {t('SESSION_CHANGES.FREEZE.END_EARLY')}
                  </Button>
                )}
                {freeze.status === 'scheduled' && (
                  <Button
                    size="small"
                    variant="text"
                    disabled={cancelFreeze.isPending}
                    onClick={() =>
                      run(() =>
                        cancelFreeze.mutateAsync({
                          freezeId: freeze.id,
                          headers: asChild,
                        }),
                      )
                    }
                  >
                    {t('SESSION_CHANGES.FREEZE.CALL_OFF')}
                  </Button>
                )}
              </span>
            )}
            {confirmEnd && freeze.status === 'active' && (
              <div className="pk-card__strip-confirm" role="alert">
                <span>
                  {t('SESSION_CHANGES.FREEZE.END_EARLY_LENT', {
                    count: lentTimes.length,
                    times: lentTimes
                      .map((time) => formatInstant(time, locale))
                      .join(' · '),
                  })}
                </span>
                <span className="pk-card__strip-actions">
                  <Button
                    size="small"
                    variant="contained"
                    disabled={endFreeze.isPending}
                    onClick={() =>
                      run(async () => {
                        await endFreeze.mutateAsync({
                          freezeId: freeze.id,
                          headers: asChild,
                        });
                        setConfirmEnd(false);
                      })
                    }
                  >
                    {t('SESSION_CHANGES.FREEZE.END_EARLY_CONFIRM')}
                  </Button>
                  <Button
                    size="small"
                    variant="text"
                    onClick={() => setConfirmEnd(false)}
                  >
                    {t('SESSION_CHANGES.FREEZE.END_EARLY_KEEP')}
                  </Button>
                </span>
              </div>
            )}
          </div>
        </div>
      )}

      {change && (
        <div className="pk-card__strip pk-card__strip--change">
          <EventRepeatRounded aria-hidden="true" />
          <div className="pk-card__strip-text">
            <strong>
              {change.kind === 'first_times'
                ? t(
                    `SESSION_CHANGES.FIRST_TIMES.${change.asked ? 'ASKED_STRIP' : 'STRIP'}${isTutor ? '_TUTOR' : ''}`,
                    {
                      name:
                        (isTutor
                          ? packageData.student?.first_name
                          : packageData.tutor?.first_name) ?? '',
                      times: weeklyPatternLabel(
                        change.pattern,
                        locale,
                        minutes,
                      ),
                      deadline: formatInstant(change.expires_at, locale),
                    },
                  )
                : t('SESSION_CHANGES.WEEKLY.STRIP', {
                    times: weeklyPatternLabel(change.pattern, locale, minutes),
                    date: shortDay(change.effective_from),
                  })}
            </strong>
            <Link to="/requests" className="pk-card__strip-link">
              {t('SESSION_CHANGES.PROPOSAL.OPEN_REQUESTS')}
            </Link>
          </div>
        </div>
      )}

      {error && <p className="pk-card__strip-error">{error}</p>}

      <div className="pk-card__change-buttons">
        {!isTutor && family && !freeze && (
          <Button
            size="small"
            variant="outlined"
            color="inherit"
            startIcon={<PauseCircleOutlineRounded />}
            onClick={() => setModal('freeze')}
          >
            {t('SESSION_CHANGES.FREEZE.BUTTON')}
          </Button>
        )}
        {/* Nor while Nafham Support is finding other times with them */}
        {family &&
          !canSet &&
          !change &&
          !freeze &&
          !noRoom &&
          !packageData.weekly_times_with_support && (
            <Button
              size="small"
              variant="outlined"
              color="inherit"
              startIcon={<EventRepeatRounded />}
              onClick={() => setModal('weekly')}
            >
              {t('SESSION_CHANGES.WEEKLY.BUTTON')}
            </Button>
          )}
      </div>

      <Dialog
        open={modal === 'freeze'}
        onClose={() => setModal(null)}
        maxWidth="sm"
        fullWidth
      >
        <FreezePackageModal
          packageData={packageData}
          handleClose={() => setModal(null)}
        />
      </Dialog>
      <Dialog
        maxWidth="md"
        fullWidth
        open={modal === 'weekly'}
        onClose={() => setModal(null)}
      >
        <ScheduleChangeModal
          packageData={packageData}
          handleClose={() => setModal(null)}
        />
      </Dialog>
    </div>
  );
};

export default PackageListCard;
