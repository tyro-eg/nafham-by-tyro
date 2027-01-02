import { FC, ReactNode, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  Alert,
  Avatar,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  MenuItem,
  Skeleton,
  TextField,
} from '@mui/material';
import {
  AccessTimeRounded,
  AddRounded,
  AddShoppingCartRounded,
  ArrowForwardRounded,
  AssignmentRounded,
  AutorenewRounded,
  CalendarMonthRounded,
  EventAvailableRounded,
  EventNoteRounded,
  MenuBookRounded,
  SettingsRounded,
  SupportAgentRounded,
  VideocamRounded,
  WarningAmberRounded,
} from '@mui/icons-material';
import { useAppSelector } from '../../redux/store';
import { selectCurrentUser } from '../../redux/user/user.selectors';
import {
  familyErrorMessage,
  useActiveChild,
  useFamily,
  useRequestTopUp,
  type FamilyChild,
  type FamilyPackage,
} from '../../hooks/useFamily';
import { useRtlClass } from '../../assets/utils/utils';
import { snackActions } from '../../assets/utils/toaster';
import { formatRelative } from '../homework/homework.utils';
import MarksTrendStrip from '../homework/marks-trend.component';
import { subjectName } from '../dashboard/dashboard.utils';
import { childColor, findChildPackage } from '../../lib/family-child';
import RenewDialog from '../payments/renew-dialog.component';
import RenewAllSheet from '../payments/renew-all-sheet.component';
import RenewAllBanner from '../payments/renew-all-banner.component';
import OpenPaymentBanner from '../payments/open-payment-banner.component';
import WaitingCourses from '../packages/waiting-courses/waiting-courses.component';
import TrialFollowUps from '../buy/trial-follow-ups.component';
import { TrialFeedbackCards } from '../trial-feedback/trial-feedback-cards.component';
import { ProgressReportCards } from '../lesson-feedback/lesson-feedback-cards.component';
import TrialRequestsCard from '../trial/trial-requests-card.component';
import {
  attentionItems,
  greetingKey,
  hoursText,
  LOW_HOURS,
  splitPackages,
} from './family-home.utils';
import heroArt from '../../assets/images/newLanding/start-learning.webp';
import emptyArt from '../../assets/images/newLanding/rafiki.svg?url';
import { onClock, zoned } from '../../lib/clock';
import { formatTime } from '../../lib/format-instant';
import ClockNote from '../../component/clock-note/clock-note.component';
import TrialCards from './trial-cards.component';
import { nameList } from './trial-stage';
import { useTrialCards } from './use-trial-cards';

import '../dashboard/dashboard.styles.scss';
import '../dashboard/tutor-dashboard.styles.scss';
import './family.styles.scss';

const DAY_MS = 24 * 60 * 60 * 1000;
const TONES = ['sky', 'mint', 'sun', 'lilac', 'coral'] as const;
/** One colour per subject, the same on every row (19 Nov 2026) */
const SUBJECT_TONES: Record<string, (typeof TONES)[number]> = {};
const subjectTone = (subject: string) => {
  if (!SUBJECT_TONES[subject]) {
    SUBJECT_TONES[subject] =
      TONES[Object.keys(SUBJECT_TONES).length % TONES.length];
  }
  return SUBJECT_TONES[subject];
};
const UPCOMING_SHOWN = 8;

/** A card with an icon title and a "see all" link, as on the tutor's dashboard */
const Section: FC<{
  title: string;
  icon: ReactNode;
  action?: { to: string; label: string; onClick?: () => void };
  className?: string;
  children: ReactNode;
}> = ({ title, icon, action, className, children }) => (
  <section className={`sd-card ${className || ''}`}>
    <header className="sd-card__header">
      <h2 className="sd-card__title td-title">
        <span className="td-title__icon" aria-hidden="true">
          {icon}
        </span>
        {title}
      </h2>
      {action && (
        <Link className="sd-card__link" to={action.to} onClick={action.onClick}>
          {action.label}
          <ArrowForwardRounded className="sd-flip" />
        </Link>
      )}
    </header>
    {children}
  </section>
);

/** Ask ops for more hours on one of the child's packages */
const TopUpDialog: FC<{ child: FamilyChild; onClose: () => void }> = ({
  child,
  onClose,
}) => {
  const { t } = useTranslation();
  const request = useRequestTopUp();
  const [packageId, setPackageId] = useState<number | ''>(
    child.packages[0]?.id ?? '',
  );
  const [hours, setHours] = useState(10);
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);

  const send = async () => {
    setError(null);
    try {
      await request.mutateAsync({
        childId: child.id,
        packageId: packageId === '' ? undefined : packageId,
        hours,
        note: note.trim() || undefined,
      });
      snackActions.success(t('FAMILY.TOP_UP.SENT'));
      onClose();
    } catch (err) {
      setError(familyErrorMessage(err, t('FAMILY.ERROR')));
    }
  };

  return (
    <Dialog open onClose={onClose} maxWidth="xs" fullWidth>
      <DialogTitle>
        {t('FAMILY.TOP_UP.TITLE', { name: child.first_name })}
      </DialogTitle>
      <DialogContent sx={{ display: 'grid', gap: 2, pt: '8px !important' }}>
        <p className="family__muted">{t('FAMILY.TOP_UP.TEXT')}</p>
        {child.packages.length > 0 && (
          <TextField
            select
            size="small"
            label={t('FAMILY.TOP_UP.PACKAGE')}
            value={packageId}
            onChange={(e) => setPackageId(Number(e.target.value))}
          >
            {child.packages.map((pkg) => (
              <MenuItem key={pkg.id} value={pkg.id}>
                {pkg.course_name} · {pkg.tutor_name}
              </MenuItem>
            ))}
          </TextField>
        )}
        <TextField
          type="number"
          size="small"
          label={t('FAMILY.TOP_UP.HOURS')}
          value={hours}
          onChange={(e) => setHours(Math.max(1, Number(e.target.value)))}
          inputProps={{ min: 1, max: 100 }}
        />
        <TextField
          size="small"
          multiline
          minRows={2}
          label={t('FAMILY.TOP_UP.NOTE')}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          inputProps={{ maxLength: 2000, dir: 'auto' }}
        />
        {error && <Alert severity="error">{error}</Alert>}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>{t('FAMILY.CANCEL')}</Button>
        <Button variant="contained" onClick={send} disabled={request.isPending}>
          {t('FAMILY.TOP_UP.SEND')}
        </Button>
      </DialogActions>
    </Dialog>
  );
};

/** Circular hours-left ring, as on the student's dashboard */
const Ring: FC<{ value: number; label: string; tone: string }> = ({
  value,
  label,
  tone,
}) => {
  const radius = 26;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.min(1, Math.max(0, value));
  return (
    <span className={`sd-ring sd-ring--${tone}`}>
      <svg viewBox="0 0 64 64" aria-hidden="true">
        <circle className="sd-ring__track" cx="32" cy="32" r={radius} />
        <circle
          className="sd-ring__value"
          cx="32"
          cy="32"
          r={radius}
          strokeDasharray={circumference}
          strokeDashoffset={circumference * (1 - clamped)}
        />
      </svg>
      <span className="sd-ring__label">{label}</span>
    </span>
  );
};

/** One package row: ring, subject, tutor and hours, and Renew when low */
const PackageRow: FC<{
  pkg: FamilyPackage;
  onRenew: (pkg: FamilyPackage) => void;
}> = ({ pkg, onRenew }) => {
  const { t } = useTranslation();
  const subject = subjectName(pkg.course_name);
  const left = pkg.hours_left;
  // Moved to another tutor: that package is renewed, never this one
  const replaced = !!pkg.replaced_by_tutor;
  const low = !replaced && left > 0 && left <= LOW_HOURS;
  return (
    <li className={`fam-pk${left > 0 ? '' : ' fam-pk--done'}`}>
      <Ring
        value={pkg.original_hours ? left / pkg.original_hours : 0}
        label={hoursText(left)}
        tone={subjectTone(subject)}
      />
      <div className="fam-pk__text">
        <span className="fam-pk__course" dir="auto">
          {subject}
        </span>
        <span className="fam-pk__meta">
          {pkg.tutor_name} ·{' '}
          {t('FAMILY.CARD.HOURS_OF', {
            left: hoursText(left),
            total: hoursText(pkg.original_hours),
          })}
        </span>
        {/* Moved to another tutor: say which package to renew instead */}
        {replaced && (
          <span className="fam-pk__meta">
            {t('PAYMENTS.RENEW.REPLACED', { tutor: pkg.replaced_by_tutor })}
          </span>
        )}
      </div>
      {low && (
        <button
          type="button"
          className="fam-pk__low"
          onClick={() => onRenew(pkg)}
        >
          {t('FAMILY.CARD.LOW')}
        </button>
      )}
      {!replaced && left <= 0 && (
        <button
          type="button"
          className="fam-pk__renew"
          onClick={() => onRenew(pkg)}
        >
          <AutorenewRounded fontSize="inherit" aria-hidden="true" />
          {t('PAYMENTS.RENEW.BUTTON')}
        </button>
      )}
    </li>
  );
};

/**
 * One child, at a glance: the numbers, the packages that still have hours
 * (used-up ones behind "Show all"), Renew on the low ones, and the way into
 * that child's pages. No "renew all low" button: the renew-all sheet offers
 * only what the server can renew online (1 of 6 low ones for one family),
 * and its own banner appears when that applies.
 */
const ChildCard: FC<{
  child: FamilyChild;
  color: string;
  onOpen: (path: string) => void;
  onRenew: (pkg: FamilyPackage) => void;
}> = ({ child, color, onOpen, onRenew }) => {
  const { t, i18n } = useTranslation();
  const [showAll, setShowAll] = useState(false);
  const split = splitPackages(child.packages);
  const rows = showAll ? [...split.withHours, ...split.usedUp] : split.shown;
  const hidden = split.moreLeft + split.usedUp.length;

  return (
    <section
      className="sd-card fam-kid"
      style={{ '--kid': color } as React.CSSProperties}
    >
      <header className="fam-kid__head">
        <Avatar className="fam-kid__avatar">{child.first_name[0]}</Avatar>
        <div className="fam-kid__who">
          <h2 className="fam-kid__name">{child.first_name}</h2>
          <span className="fam-kid__login">
            {child.login_enabled
              ? t('FAMILY.SETTINGS.OWN_LOGIN')
              : t('FAMILY.SETTINGS.THROUGH_YOU')}
          </span>
        </div>
        <div className="fam-kid__head-actions">
          <Button
            variant="outlined"
            size="small"
            endIcon={<ArrowForwardRounded className="sd-flip" />}
            onClick={() => onOpen('/my_sessions')}
          >
            {t('FAMILY.CARD.OPEN_AS', { name: child.first_name })}
          </Button>
        </div>
      </header>

      <dl className="fam-kid__facts">
        <div>
          <dt>{t('FAMILY.CARD.HOURS_LEFT')}</dt>
          <dd>{hoursText(child.hours_left)}</dd>
        </div>
        <div>
          <dt>{t('FAMILY.CARD.LESSONS')}</dt>
          <dd>{child.lessons_completed}</dd>
        </div>
        <div>
          <dt>{t('FAMILY.CARD.HOMEWORK_DUE')}</dt>
          <dd>{child.homework_due}</dd>
        </div>
        <div>
          <dt>{t('FAMILY.CARD.LATEST_NOTE')}</dt>
          <dd>
            {child.latest_note_at
              ? formatRelative(child.latest_note_at, i18n.language)
              : t('FAMILY.CARD.NO_NOTE')}
          </dd>
        </div>
      </dl>

      {child.homework && (
        <div className="fam-hw">
          <div className="fam-card__header">
            <h3 className="fam-card__title">{t('FAMILY.HW.TITLE')}</h3>
            <button
              type="button"
              className="fam-card__link"
              onClick={() => onOpen(`/homework?student=${child.id}`)}
            >
              {t('FAMILY.HW.OPEN_LINK')}
              <ArrowForwardRounded className="sd-flip" />
            </button>
          </div>
          <ul className="fam-hw__facts">
            <li>
              <strong>{child.homework.open}</strong>
              {t('FAMILY.HW.OPEN')}
            </li>
            <li className={child.homework.late > 0 ? 'fam-hw__late' : ''}>
              <strong>{child.homework.late}</strong>
              {t('FAMILY.HW.LATE')}
            </li>
            <li>
              <strong>{child.homework.handed_in_this_week}</strong>
              {t('FAMILY.HW.HANDED_IN_WEEK')}
              {child.homework.handed_in_late_this_week > 0 && (
                <span className="fam-hw__note">
                  {t('FAMILY.HW.OF_THEM_LATE', {
                    count: child.homework.handed_in_late_this_week,
                  })}
                </span>
              )}
            </li>
            <li>
              <strong>
                {child.homework.average_mark === null
                  ? '–'
                  : `${Math.round(child.homework.average_mark)}%`}
              </strong>
              {child.homework.average_mark === null
                ? t('FAMILY.HW.NO_MARKS')
                : t('FAMILY.HW.AVERAGE')}
            </li>
          </ul>
          {child.homework.marks && child.homework.marks.length > 0 && (
            <MarksTrendStrip
              className="fam-hw__marks"
              marks={child.homework.marks}
              trend={child.homework.trend}
            />
          )}
        </div>
      )}

      <div className="fam-card__header">
        <h3 className="fam-card__title">{t('FAMILY.CARD.WITH_HOURS')}</h3>
        <button
          type="button"
          className="fam-card__link"
          onClick={() => onOpen('/my_packages')}
        >
          {t('NAVIGATION.PACKAGES')}
          <ArrowForwardRounded className="sd-flip" />
        </button>
      </div>
      {child.packages.length === 0 && (
        <p className="fam-muted">{t('FAMILY.CARD.NO_PACKAGES')}</p>
      )}
      {child.packages.length > 0 &&
        split.withHours.length === 0 &&
        !showAll && <p className="fam-muted">{t('FAMILY.CARD.NONE_LEFT')}</p>}
      <ul className="fam-pks">
        {rows.map((pkg) => (
          <PackageRow key={pkg.id} pkg={pkg} onRenew={onRenew} />
        ))}
      </ul>
      {hidden > 0 && (
        <div className="fam-kid__more">
          <span>
            {[
              split.moreLeft > 0 &&
                t('FAMILY.CARD.MORE_LEFT', { count: split.moreLeft }),
              split.usedUp.length > 0 &&
                t('FAMILY.CARD.USED_UP', { count: split.usedUp.length }),
            ]
              .filter(Boolean)
              .join(' · ')}
          </span>
          <button
            type="button"
            className="fam-card__link"
            aria-expanded={showAll}
            onClick={() => setShowAll((all) => !all)}
          >
            {showAll ? t('FAMILY.CARD.SHOW_LESS') : t('FAMILY.CARD.SHOW_ALL')}
          </button>
        </div>
      )}
    </section>
  );
};

/**
 * The parent's home (19 Nov 2026): a calm header with one main action,
 * three clickable tiles, each child's card, and a side column with the
 * coming sessions and the latest notes.
 */
const FamilyHome: FC = () => {
  const { t, i18n } = useTranslation();
  const rtlClass = useRtlClass();
  const navigate = useNavigate();
  const currentUser = useAppSelector(selectCurrentUser);
  const family = useFamily();
  const children = family.data?.children;
  const { choose } = useActiveChild(children);
  const [topUpFor, setTopUpFor] = useState<FamilyChild | null>(null);
  const [renewing, setRenewing] = useState<{
    pkg: FamilyPackage;
    child: FamilyChild;
  } | null>(null);
  // `?renew=all` (the nudge's link) opens the renew-all sheet at once;
  // `?renew=<package id>` (the app's handoff) opens that package's dialog
  // once the family has loaded and the child owning it is known
  const [searchParams, setSearchParams] = useSearchParams();
  const [renewingAll, setRenewingAll] = useState(
    () => searchParams.get('renew') === 'all',
  );
  const dropRenewParam = () => {
    if (searchParams.has('renew')) {
      searchParams.delete('renew');
      setSearchParams(searchParams, { replace: true });
    }
  };
  const closeRenewAll = () => {
    setRenewingAll(false);
    dropRenewParam();
  };
  useEffect(() => {
    const packageId = Number(searchParams.get('renew'));
    if (!(packageId > 0) || !children) return;
    const found = findChildPackage(children, packageId);
    if (found) setRenewing(found);
    dropRenewParam();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [children]);
  const loading = family.isLoading;
  const locale = `${i18n.language}-u-nu-latn`;

  const open = (child: FamilyChild, path: string) => {
    choose(child.id);
    navigate(path);
  };

  // Every child's coming lessons, soonest first, with the child they belong to
  const upcoming = useMemo(() => {
    const rows = (children ?? []).flatMap((child, index) =>
      (child.upcoming ?? []).map((session) => ({
        child,
        color: childColor(index),
        session,
      })),
    );
    rows.sort((a, b) =>
      a.session.start_time.localeCompare(b.session.start_time),
    );
    return rows.slice(0, UPCOMING_SHOWN);
  }, [children]);

  const totals = useMemo(() => {
    const kids = children ?? [];
    const weekAhead = Date.now() + 7 * DAY_MS;
    return {
      // Decimals arrive as strings ("8.0"); adding strings would join them
      hours: kids.reduce((sum, c) => sum + Number(c.hours_left), 0),
      packagesWithHours: kids.reduce(
        (sum, c) => sum + c.packages.filter((p) => p.hours_left > 0).length,
        0,
      ),
      lessonsThisWeek: kids.reduce(
        (sum, c) =>
          sum +
          (c.upcoming ?? []).filter(
            (s) => new Date(s.start_time).getTime() < weekAhead,
          ).length,
        0,
      ),
      homework: kids.reduce((sum, c) => sum + c.homework_due, 0),
    };
  }, [children]);

  const trials = useTrialCards(children);
  const next = upcoming[0];
  const later = upcoming.slice(1);
  const many = (children?.length ?? 0) > 1;
  const attention = useMemo(
    () => attentionItems<FamilyPackage, FamilyChild>(children ?? []),
    [children],
  );
  const greeting = t(`FAMILY.HERO.${greetingKey(zoned().getHours())}`, {
    name: currentUser?.first_name ?? '',
  });
  const latestNotes = (children ?? []).filter((c) => c.latest_note_at);
  const colorOf = (child: FamilyChild) =>
    childColor(Math.max(0, (children ?? []).indexOf(child)));

  const startsIn = (iso: string) => {
    const diffMs = new Date(iso).getTime() - Date.now();
    if (diffMs <= 0) return t('DASHBOARD.NEXT.LIVE_NOW');
    const minutes = Math.round(diffMs / 60000);
    if (minutes < 60) {
      return t('DASHBOARD.NEXT.IN_MINUTES', { count: Math.max(1, minutes) });
    }
    const hours = Math.round(minutes / 60);
    if (hours < 24) return t('DASHBOARD.NEXT.IN_HOURS', { count: hours });
    return t('DASHBOARD.NEXT.IN_DAYS', { count: Math.round(hours / 24) });
  };
  const dayAndTime = (iso: string, withDate = false) =>
    new Date(iso).toLocaleString(
      locale,
      onClock({
        weekday: 'short',
        ...(withDate ? { day: 'numeric', month: 'short' } : {}),
        hour: 'numeric',
        minute: '2-digit',
      }),
    );
  const timeOf = (iso: string) => formatTime(iso, locale);

  const heroMessage = (() => {
    if (loading) return '';
    if (!next) {
      return trials.toBook.length > 0
        ? t('FAMILY.HERO.TRIAL', {
            names: nameList(trials.toBook, i18n.language),
          })
        : t('FAMILY.HERO.NO_NEXT');
    }
    const live = next.session.status === 'open';
    return t('FAMILY.HERO.NEXT', {
      child: next.child.first_name,
      subject: subjectName(next.session.course_name),
      tutor: next.session.tutor_name,
      when: live
        ? t('FAMILY.CARD.LIVE').toLowerCase()
        : startsIn(next.session.start_time).toLowerCase(),
    });
  })();

  const tiles = [
    {
      key: 'hours',
      tone: 'sky',
      icon: <AccessTimeRounded />,
      value: t('FAMILY.TILES.HOURS_UNIT', { count: hoursText(totals.hours) }),
      label: t('FAMILY.TILES.HOURS', { count: totals.packagesWithHours }),
      to: '/my_packages',
    },
    {
      key: 'next',
      tone: 'mint',
      icon: <EventNoteRounded />,
      value: next
        ? next.session.status === 'open'
          ? t('FAMILY.CARD.LIVE')
          : formatRelative(next.session.start_time, i18n.language)
        : t('FAMILY.TILES.NONE'),
      label: next
        ? t('FAMILY.TILES.NEXT', {
            subject: subjectName(next.session.course_name),
            child: next.child.first_name,
          })
        : t('FAMILY.TILES.COMING_UP'),
      to: '/calendar',
    },
    {
      key: 'week',
      tone: 'lilac',
      icon: <CalendarMonthRounded />,
      value: String(totals.lessonsThisWeek),
      label: t('FAMILY.TILES.WEEK'),
      to: '/calendar',
    },
    {
      key: 'homework',
      tone: 'sun',
      icon: <AssignmentRounded />,
      value: String(totals.homework),
      label: t('FAMILY.TILES.HOMEWORK'),
      to: '/homework',
    },
  ];

  const initials = `${currentUser?.first_name?.[0] || ''}${
    currentUser?.last_name?.[0] || ''
  }`.toUpperCase();

  return (
    <div className={`student-dashboard family-home ${rtlClass}`}>
      <div className="container sd-container fam-container">
        {/* ---------- Welcome, as on the tutor's dashboard ---------- */}
        <section className="sd-hero fam-hero">
          <div className="sd-hero__content">
            <div className="sd-hero__identity">
              <Avatar
                src={currentUser?.avatar || undefined}
                alt={currentUser?.first_name}
                className="sd-hero__avatar"
              >
                {initials}
              </Avatar>
              {family.data?.name && (
                <span className="sd-hero__eyebrow">
                  {t('FAMILY.HERO.EYEBROW', { name: family.data.name })}
                  {children && children.length > 0 && (
                    <>
                      {' '}
                      · {t('FAMILY.HERO.CHILDREN', { count: children.length })}
                    </>
                  )}
                </span>
              )}
            </div>
            <h1 className="sd-hero__title">{greeting} 👋</h1>
            {loading || (trials.loading && !next) ? (
              <Skeleton className="sd-hero__skeleton" width="70%" height={28} />
            ) : (
              <p className="sd-hero__message">{heroMessage}</p>
            )}
            <div className="sd-hero__actions">
              <Button
                component={Link}
                to="/my_packages"
                className="sd-hero__primary"
                startIcon={<EventAvailableRounded />}
              >
                {t('NAVIGATION.PACKAGES')}
              </Button>
              <Button
                component={Link}
                to="/family/settings"
                className="sd-hero__secondary"
                startIcon={<SettingsRounded />}
              >
                {t('FAMILY.SETTINGS.TITLE')}
              </Button>
              <Button
                component={Link}
                to="/messages"
                className="sd-hero__secondary"
                startIcon={<SupportAgentRounded />}
              >
                {t('FAMILY.SUPPORT')}
              </Button>
            </div>
          </div>
          <img src={heroArt} alt="" className="sd-hero__art" />
        </section>

        <TrialCards rows={trials.rows} onOpen={open} />

        {family.data && !family.data.terms.accepted && (
          <Alert
            severity="warning"
            className="fam-notice"
            action={
              <Button component={Link} to="/family/settings" color="inherit">
                {t('FAMILY.TERMS.REVIEW')}
              </Button>
            }
          >
            {t('FAMILY.TERMS.PENDING')}
          </Alert>
        )}
        <OpenPaymentBanner />
        {/* Paid for, still waiting for a tutor: every child's */}
        <WaitingCourses />
        {!loading && !trials.loading && (
          <TrialFollowUps hide={trials.followUpIds} />
        )}
        {/* The tutors' feedback after free trials, with each child's name */}
        <TrialFeedbackCards showStudent />
        {/* Every few lessons: the tutors' progress reports, and lessons to rate */}
        <ProgressReportCards showStudent />
        <RenewAllBanner onOpen={() => setRenewingAll(true)} />
        {renewingAll && (
          <RenewAllSheet
            onClose={closeRenewAll}
            onRequestInstead={(packageId) => {
              closeRenewAll();
              const found = findChildPackage(children, packageId);
              if (found) setTopUpFor(found.child);
            }}
            onRenewOne={(packageId) => {
              closeRenewAll();
              const found = findChildPackage(children, packageId);
              if (found) setRenewing(found);
            }}
          />
        )}

        {/* ---------- Highlights ---------- */}
        <div className="sd-stats">
          {tiles.map((tile) => (
            <Link
              key={tile.key}
              to={tile.to}
              className={`sd-stat sd-stat--${tile.tone} sd-stat--link`}
              onClick={() => choose('all')}
            >
              <span className="sd-stat__icon" aria-hidden="true">
                {tile.icon}
              </span>
              {loading ? (
                <Skeleton width={56} height={44} />
              ) : (
                <span className="sd-stat__value">{tile.value}</span>
              )}
              <span className="sd-stat__label" dir="auto">
                {loading ? '' : tile.label}
              </span>
            </Link>
          ))}
        </div>

        {/* Free trials waiting for an instructor, for every child */}
        {children && children.length > 0 && !trials.loading && (
          <TrialRequestsCard
            allChildren
            showStudent={many}
            hide={trials.requestIds}
          />
        )}

        <div className="sd-grid fam-grid">
          <div className="sd-col">
            {loading && <Skeleton variant="rounded" height={360} />}

            {/* ---------- Up next, for every child ---------- */}
            {children && children.length > 0 && (
              <Section
                title={t('FAMILY.CARD.COMING_UP')}
                icon={<CalendarMonthRounded />}
                action={{
                  to: '/calendar',
                  label: t('NAVIGATION.CALENDAR'),
                  onClick: () => choose('all'),
                }}
              >
                <ClockNote line />
                {!next && (
                  <div className="sd-empty">
                    <img src={emptyArt} alt="" className="sd-empty__art" />
                    <p className="sd-empty__text">
                      {t('FAMILY.UPCOMING.NONE_TEXT')}
                    </p>
                    <Button
                      component={Link}
                      to="/my_packages"
                      variant="outlined"
                    >
                      {t('NAVIGATION.PACKAGES')}
                    </Button>
                  </div>
                )}
                {next && (
                  <div
                    className={`sd-next${
                      next.session.status === 'open' ? ' sd-next--live' : ''
                    }`}
                  >
                    <div className="sd-next__date" aria-hidden="true">
                      <span className="sd-next__month">
                        {new Date(next.session.start_time).toLocaleDateString(
                          locale,
                          onClock({ month: 'short' }),
                        )}
                      </span>
                      <span className="sd-next__daynum">
                        {new Date(next.session.start_time).toLocaleDateString(
                          locale,
                          onClock({ day: 'numeric' }),
                        )}
                      </span>
                    </div>
                    <div className="sd-next__body">
                      <span className="sd-next__chip">
                        {next.session.status === 'open' && (
                          <span className="sd-next__pulse" />
                        )}
                        {next.session.status === 'open'
                          ? t('FAMILY.CARD.LIVE')
                          : startsIn(next.session.start_time)}
                      </span>
                      <h3 className="sd-next__subject" dir="auto">
                        {subjectName(next.session.course_name)}
                      </h3>
                      <p className="sd-next__when">
                        {dayAndTime(next.session.start_time)} –{' '}
                        {timeOf(next.session.end_time)} ·{' '}
                        {next.session.tutor_name}
                      </p>
                      <span className="sd-next__tutor">
                        <Avatar
                          className="fam-kid-dot"
                          style={{ backgroundColor: next.color }}
                        >
                          {next.child.first_name[0]}
                        </Avatar>
                        {next.child.first_name}
                      </span>
                    </div>
                    <Button
                      variant="contained"
                      size="large"
                      startIcon={
                        next.session.status === 'open' ? (
                          <VideocamRounded />
                        ) : (
                          <EventNoteRounded />
                        )
                      }
                      onClick={() => open(next.child, '/my_sessions')}
                      className="sd-next__join"
                    >
                      {next.session.status === 'open'
                        ? t('DASHBOARD.NEXT.JOIN')
                        : t('FAMILY.CARD.OPEN')}
                    </Button>
                  </div>
                )}

                {later.length > 0 && (
                  <>
                    <h3 className="sd-subheading">
                      {t('DASHBOARD.NEXT.LATER')}
                    </h3>
                    <ol className="sd-timeline">
                      {later.map(({ child, color, session }) => (
                        <li key={session.id} className="sd-timeline__item">
                          <span className="sd-timeline__dot" />
                          <div className="sd-timeline__card">
                            <div className="sd-timeline__main">
                              <span className="sd-timeline__subject" dir="auto">
                                {subjectName(session.course_name)}
                                {session.status === 'open' && (
                                  <span className="fam-live">
                                    {t('FAMILY.CARD.LIVE')}
                                  </span>
                                )}
                              </span>
                              <span className="sd-timeline__meta">
                                {dayAndTime(session.start_time, true)} ·{' '}
                                {session.tutor_name}
                              </span>
                            </div>
                            <span className="sd-timeline__tutor">
                              <Avatar
                                className="fam-kid-dot"
                                style={{ backgroundColor: color }}
                              >
                                {child.first_name[0]}
                              </Avatar>
                              <span>{child.first_name}</span>
                            </span>
                          </div>
                        </li>
                      ))}
                    </ol>
                  </>
                )}
              </Section>
            )}

            {children && children.length === 0 && (
              <div className="sd-card fam-empty">
                <p className="fam-empty__title">{t('FAMILY.EMPTY')}</p>
                <div className="fam-empty__actions">
                  <Button
                    component={Link}
                    to="/buy"
                    variant="contained"
                    startIcon={<AddShoppingCartRounded />}
                  >
                    {t('BUY.FIRST_COURSE')}
                  </Button>
                  <Button
                    component={Link}
                    to="/family/settings"
                    variant="text"
                    startIcon={<AddRounded />}
                  >
                    {t('FAMILY.SETTINGS.ADD_CHILD')}
                  </Button>
                </div>
              </div>
            )}
          </div>

          {children && children.length > 0 && (
            <aside className="sd-col sd-col--side">
              {/* ---------- What to look at, like the tutor's card ---------- */}
              <Section
                title={t('TUTOR_DASHBOARD.ATTENTION.TITLE')}
                icon={<WarningAmberRounded />}
              >
                {attention.length === 0 ? (
                  <p className="td-ok">{t('FAMILY.ATTENTION.EMPTY')}</p>
                ) : (
                  <ul className="td-attention">
                    {attention.map((item) => {
                      const { child } = item;
                      const key =
                        item.kind === 'late'
                          ? `late-${child.id}`
                          : `${item.kind}-${item.pkg.id}`;
                      const hours =
                        item.kind === 'late'
                          ? 0
                          : Number(hoursText(item.pkg.hours_left));
                      const reason =
                        item.kind === 'low'
                          ? t('FAMILY.ATTENTION.LOW', {
                              hours: t('FAMILY.CARD.HOURS', { count: hours }),
                            })
                          : item.kind === 'idle'
                            ? t('FAMILY.ATTENTION.IDLE', {
                                hours: t('FAMILY.CARD.HOURS', { count: hours }),
                              })
                            : t('FAMILY.ATTENTION.LATE', { count: item.count });
                      const act =
                        item.kind === 'low'
                          ? {
                              label: t('PAYMENTS.RENEW.BUTTON'),
                              go: () => setRenewing({ pkg: item.pkg, child }),
                            }
                          : item.kind === 'idle'
                            ? {
                                label: t('FAMILY.ATTENTION.SET_TIMES'),
                                go: () => open(child, '/my_packages'),
                              }
                            : {
                                label: t('FAMILY.HW.OPEN_LINK'),
                                go: () =>
                                  open(child, `/homework?student=${child.id}`),
                              };
                      return (
                        <li key={key} className="td-attention__item fam-attn">
                          <Avatar
                            className="td-attention__avatar fam-attn__avatar"
                            style={{ backgroundColor: colorOf(child) }}
                          >
                            {child.first_name[0]}
                          </Avatar>
                          <div className="td-attention__text">
                            <span className="td-attention__name" dir="auto">
                              {item.kind === 'late'
                                ? child.first_name
                                : `${child.first_name} · ${subjectName(
                                    item.pkg.course_name,
                                  )}`}
                            </span>
                            <span
                              className={`td-attention__reason td-attention__reason--${
                                item.kind === 'idle' ? 'idle' : 'low'
                              }`}
                            >
                              {reason}
                            </span>
                          </div>
                          <button
                            type="button"
                            className="fam-attn__go"
                            onClick={act.go}
                          >
                            {act.label}
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </Section>

              <Section
                title={t('FAMILY.NOTES.TITLE')}
                icon={<MenuBookRounded />}
                action={{
                  to: '/family/notes',
                  label: t('FAMILY.CARD.SHOW_ALL'),
                }}
              >
                {latestNotes.length === 0 ? (
                  <p className="sd-muted">{t('FAMILY.NOTES_CARD.EMPTY')}</p>
                ) : (
                  <ul className="fam-notes__list">
                    {latestNotes.map((child) => (
                      <li key={child.id}>
                        <MenuBookRounded aria-hidden="true" />
                        <Link to="/family/notes">{child.first_name}</Link>
                        <span>
                          {formatRelative(
                            child.latest_note_at as string,
                            i18n.language,
                          )}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </Section>
            </aside>
          )}
        </div>

        {/* ---------- Each child, two to a row on wide screens ---------- */}
        {children && children.length > 0 && (
          <div className="fam-kids">
            {children?.map((child, index) => (
              <ChildCard
                key={child.id}
                child={child}
                color={childColor(index)}
                onOpen={(path) => open(child, path)}
                onRenew={(pkg) => setRenewing({ pkg, child })}
              />
            ))}
          </div>
        )}

        {renewing && (
          <RenewDialog
            packageId={renewing.pkg.id}
            packageType={renewing.pkg.package_type}
            hoursLeft={renewing.pkg.hours_left}
            onClose={() => setRenewing(null)}
            onRequestInstead={() => {
              const { child } = renewing;
              setRenewing(null);
              setTopUpFor(child);
            }}
          />
        )}
      </div>
      {topUpFor && (
        <TopUpDialog child={topUpFor} onClose={() => setTopUpFor(null)} />
      )}
    </div>
  );
};

export default FamilyHome;
