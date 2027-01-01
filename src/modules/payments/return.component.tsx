import { FC, useEffect, useRef } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Button, CircularProgress } from '@mui/material';
import { useQueryClient } from '@tanstack/react-query';
import {
  CheckCircleRounded,
  ErrorOutlineRounded,
  HourglassTopRounded,
  LockRounded,
  PersonSearchRounded,
} from '@mui/icons-material';
import { useAppSelector } from '../../redux/store';
import { selectCurrentUser } from '../../redux/user/user.selectors';
import {
  errorStatus,
  usePayment,
  type Payment,
  type PaymentLine,
  type PaymentStatus,
} from '../../hooks/usePayments';
import { formatMoney } from '../../lib/money';
import { appPaymentCompleteUrl } from '../../lib/from-app';
import { trackPurchase } from '../../lib/analytics';
import { subjectName } from '../dashboard/dashboard.utils';
import { settleCheckout } from '../buy/buy.types';
import { usualTimesList } from '../../lib/usual-times';
import {
  lineTimesWording,
  timesNextSteps,
  type LineTimesWording,
} from './return-lines';
import { rememberReturnTo } from '../../lib/return-to';
import './payments.styles.scss';

type Tone = 'wait' | 'good' | 'bad' | 'info';

const TONES: Record<PaymentStatus, Tone> = {
  created: 'wait',
  pending: 'wait',
  paid: 'wait',
  fulfilled: 'good',
  needs_review: 'info',
  failed: 'bad',
  cancelled: 'bad',
  expired: 'bad',
  refunded: 'info',
  partially_refunded: 'info',
  disputed: 'info',
};

/** A line's sentence for what became of its weekly times, naming the
 * times when the backend sent them */
const TIMES_LINES: Record<
  NonNullable<LineTimesWording>,
  { times: string; plain: string }
> = {
  booked: {
    times: 'PAYMENTS.RETURN.LINE_TIMES_SENT',
    plain: 'PAYMENTS.RETURN.LINE_SENT',
  },
  support: {
    times: 'PAYMENTS.RETURN.LINE_TIMES_SUPPORT',
    plain: 'PAYMENTS.RETURN.LINE_SUPPORT',
  },
  pending: {
    times: 'PAYMENTS.RETURN.LINE_TIMES_PENDING',
    plain: 'PAYMENTS.RETURN.LINE_PENDING',
  },
};

/** A line bought as a new course (with a tutor or to be matched), not a top-up */
const isNewCourse = (line: PaymentLine) =>
  line.kind === 'new_package' ||
  line.kind === 'match_pending' ||
  line.kind === 'match_done';

/**
 * Where Nomod sends the payer back. The `outcome` in the URL is only a hint
 * for the first paint: the page polls the payment until the webhook (or the
 * backend's own check with Nomod) has settled it. A fulfilled payment lists
 * every line and what became of it: hours added, a top-up, or a tutor
 * still being matched.
 */
const PaymentReturn: FC = () => {
  const { t, i18n } = useTranslation();
  const { slug } = useParams<{ slug: string }>();
  const [params] = useSearchParams();
  const outcome = params.get('outcome');
  const currentUser = useAppSelector(selectCurrentUser);
  const signedIn = !!currentUser;
  const payment = usePayment(slug, signedIn);
  const tracked = useRef(false);
  const queryClient = useQueryClient();
  const locale = `${i18n.language}-u-nu-latn`;

  // One purchase event per fulfilled payment seen here. Paying changes the
  // packages, lessons and family totals, so everything cached from before
  // the payment is refetched; otherwise "See my packages" shows no package
  useEffect(() => {
    const data = payment.data;
    if (!data || data.status !== 'fulfilled' || tracked.current) return;
    tracked.current = true;
    queryClient.invalidateQueries();
    trackPurchase(
      data.slug,
      data.amount,
      data.currency,
      data.lines.map((line) => ({
        item_id: `package-${line.package_id ?? line.id}`,
        item_name: `${line.hours}h ${line.course_name}`,
        price: line.price,
        quantity: 1,
        item_category: line.kind,
      })),
    );
  }, [payment.data, queryClient]);

  // The basket this payment came from: emptied once the money was taken,
  // kept for another try when the payment failed or was cancelled
  const settledStatus = payment.data?.final ? payment.data.status : undefined;
  const payerId = currentUser?.id;
  useEffect(() => {
    if (slug && settledStatus && payerId) {
      settleCheckout(payerId, slug, settledStatus);
    }
  }, [slug, settledStatus, payerId]);

  // A payment the app started goes back to the app once it has settled;
  // the browser the app opened closes on that link
  const appUrl =
    payment.data?.final && payment.data.client === 'mobile'
      ? appPaymentCompleteUrl(payment.data.slug, payment.data.status)
      : null;
  useEffect(() => {
    if (appUrl) window.location.href = appUrl;
  }, [appUrl]);

  const packagesPath =
    currentUser?.type === 'Parent' ? '/family' : '/my_packages';

  const render = (
    tone: Tone,
    title: string,
    text: string,
    actions: JSX.Element,
    body?: JSX.Element,
  ) => (
    <main className={`pay-return pay-return--${tone}`}>
      <div className="pay-return__card">
        <span className="pay-return__icon" aria-hidden="true">
          {tone === 'wait' && <CircularProgress size={48} />}
          {tone === 'good' && <CheckCircleRounded />}
          {tone === 'bad' && <ErrorOutlineRounded />}
          {tone === 'info' && <HourglassTopRounded />}
        </span>
        <h1>{title}</h1>
        <p>{text}</p>
        {body}
        {actions}
      </div>
    </main>
  );

  if (!signedIn) {
    const hint =
      outcome === 'success'
        ? t('PAYMENTS.RETURN.FULFILLED_HINT')
        : outcome === 'cancelled'
          ? t('PAYMENTS.RETURN.CANCELLED')
          : t('PAYMENTS.RETURN.FAILED');
    return render(
      outcome === 'success' ? 'good' : 'bad',
      hint,
      t('PAYMENTS.RETURN.SIGN_IN'),
      <Button
        component={Link}
        to="/login"
        variant="contained"
        // Signing in brings them back to this receipt
        onClick={() =>
          rememberReturnTo(
            `${window.location.pathname}${window.location.search}`,
          )
        }
      >
        {t('LOGIN.TITLE')}
      </Button>,
    );
  }

  if (payment.isError) {
    const missing = errorStatus(payment.error) === 404;
    return render(
      'bad',
      missing ? t('PAYMENTS.RETURN.NOT_FOUND') : t('FAMILY.ERROR'),
      '',
      <Button component={Link} to={packagesPath} variant="contained">
        {t('PAYMENTS.RETURN.SEE_PACKAGES')}
      </Button>,
    );
  }

  const data: Payment | undefined = payment.data;
  // A declined card, or coming back without paying, leaves the payment open
  // on our side: nothing more is coming, so the page stops waiting and
  // offers the way back. It keeps polling, and turns good if money arrives.
  const unfinished =
    !!data &&
    !data.final &&
    data.open &&
    (data.status === 'failed' || (outcome !== null && outcome !== 'success'));
  if (!data || (!data.final && !unfinished)) {
    return render(
      'wait',
      t('PAYMENTS.RETURN.CONFIRMING'),
      t('PAYMENTS.RETURN.CONFIRMING_TEXT'),
      <p className="pay-return__secure">
        <LockRounded fontSize="inherit" />{' '}
        {outcome === 'success'
          ? t('PAYMENTS.RETURN.KEEP_OPEN')
          : t('PAYMENTS.RETURN.CHECKING')}
      </p>,
    );
  }

  const tone = unfinished ? 'bad' : TONES[data.status];
  const hours = data.lines.reduce((sum, line) => sum + line.hours, 0);
  const amount = formatMoney(data.amount, data.currency, i18n.language);
  const matches = data.lines.filter(
    (line) => line.kind === 'match_pending',
  ).length;
  const newCourses = data.lines.some(isNewCourse);
  const titles: Partial<Record<PaymentStatus, [string, string]>> = {
    fulfilled: [
      t('PAYMENTS.RETURN.FULFILLED'),
      matches > 0
        ? t('PAYMENTS.RETURN.FULFILLED_MIXED', { amount })
        : t('PAYMENTS.RETURN.FULFILLED_TEXT', { count: hours, amount }),
    ],
    needs_review: [
      t('PAYMENTS.RETURN.REVIEW'),
      t('PAYMENTS.RETURN.REVIEW_TEXT'),
    ],
    failed: [t('PAYMENTS.RETURN.FAILED'), t('PAYMENTS.RETURN.FAILED_TEXT')],
    cancelled: [
      t('PAYMENTS.RETURN.CANCELLED'),
      t('PAYMENTS.RETURN.FAILED_TEXT'),
    ],
    expired: [t('PAYMENTS.RETURN.EXPIRED'), t('PAYMENTS.RETURN.EXPIRED_TEXT')],
  };
  const [title, text] = unfinished
    ? [
        t(
          outcome === 'cancelled'
            ? 'PAYMENTS.RETURN.CANCELLED'
            : 'PAYMENTS.RETURN.FAILED',
        ),
        t('PAYMENTS.RETURN.FAILED_TEXT'),
      ]
    : (titles[data.status] ?? [
        t(`PAYMENTS.STATUS.${data.status}`),
        t('PAYMENTS.RETURN.REVIEW_TEXT'),
      ]);
  // The same checkout is still open at Nomod: trying again reopens it
  const resumeUrl = unfinished ? data.checkout_url : null;
  const packageId = data.lines.find((line) => line.package_id)?.package_id;
  const tryAgain = newCourses
    ? '/buy'
    : `/my_packages?renew=${packageId ?? ''}`;

  // The weekly times as the backend reports them: booked, or asked for
  const timesSteps = timesNextSteps(data.lines);

  const lineText = (line: PaymentLine) => {
    const values = {
      hours: line.hours,
      course: subjectName(line.course_name),
      student: line.student_first_name,
      tutor: line.tutor_name ?? '',
    };
    const wording = lineTimesWording(line);
    if (wording) {
      const keys = TIMES_LINES[wording];
      const times = usualTimesList(line.picked_times ?? [], locale);
      return times
        ? t(keys.times, { ...values, times })
        : t(keys.plain, values);
    }
    switch (line.kind) {
      case 'top_up':
        return t('PAYMENTS.RETURN.LINE_TOP_UP', values);
      case 'match_pending':
        // Only a course bought on the website is promised a tutor in two days
        return data.origin === 'checkout'
          ? t('PAYMENTS.RETURN.LINE_MATCH', values)
          : t('PAYMENTS.RETURN.LINE_MATCH_BY_TEAM', values);
      default:
        return t('PAYMENTS.RETURN.LINE_NEW', values);
    }
  };

  const body =
    tone === 'good' ? (
      <div className="pay-return__lines">
        <ul>
          {data.lines.map((line) => (
            <li key={line.id} dir="auto">
              {line.kind === 'match_pending' ? (
                <PersonSearchRounded fontSize="small" />
              ) : (
                <CheckCircleRounded fontSize="small" />
              )}
              {lineText(line)}
            </li>
          ))}
        </ul>
        {newCourses && (
          <p className="pay-return__next">
            {t(
              timesSteps === 'booked'
                ? 'PAYMENTS.RETURN.NEXT_STEPS_TIMES'
                : timesSteps === 'pending'
                  ? 'PAYMENTS.RETURN.NEXT_STEPS_ASKED'
                  : 'PAYMENTS.RETURN.NEXT_STEPS',
            )}
          </p>
        )}
      </div>
    ) : undefined;

  return render(
    tone,
    title,
    text,
    <div className="pay-return__actions">
      {appUrl && (
        <Button href={appUrl} variant="contained">
          {t('PAYMENTS.RETURN.BACK_TO_APP')}
        </Button>
      )}
      {resumeUrl && (
        <Button href={resumeUrl} variant={appUrl ? 'outlined' : 'contained'}>
          {t('PAYMENTS.RETURN.TRY_AGAIN')}
        </Button>
      )}
      {tone === 'bad' && (newCourses || packageId) && (
        <Button
          component={Link}
          to={tryAgain}
          variant={appUrl || resumeUrl ? 'outlined' : 'contained'}
        >
          {t(
            resumeUrl
              ? newCourses
                ? 'PAYMENTS.RETURN.BACK_TO_BASKET'
                : 'PAYMENTS.RETURN.BACK_TO_PACKAGE'
              : 'PAYMENTS.RETURN.TRY_AGAIN',
          )}
        </Button>
      )}
      <Button
        component={Link}
        to={packagesPath}
        variant={tone === 'bad' || appUrl ? 'outlined' : 'contained'}
      >
        {t('PAYMENTS.RETURN.SEE_PACKAGES')}
      </Button>
      <Button component={Link} to="/payments" variant="text">
        {t('PAYMENTS.RETURN.RECEIPTS')}
      </Button>
    </div>,
    body,
  );
};

export default PaymentReturn;
