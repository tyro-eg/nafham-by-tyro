import type { Payment, PaymentLine } from '../../hooks/usePayments';

/**
 * What the return page says about a bought line's weekly times, from what
 * the backend reports (`times_status`), never from the basket that was sent:
 * - booked: the times are booked every week
 * - support: some or none could be booked; support will be in touch
 * - pending: the times are being booked
 * - null: no times were picked (or an older backend): the plain line
 *
 * `gaveUp`: the page stopped waiting for the booking (TIMES_WAIT_MS), so
 * times still being booked read as support's, not "being booked" for ever.
 */
export type LineTimesWording = 'booked' | 'support' | 'pending' | null;

export const lineTimesWording = (
  line: PaymentLine,
  gaveUp = false,
): LineTimesWording => {
  switch (line.times_status) {
    case 'booked':
      return 'booked';
    case 'partly_booked':
    case 'not_booked':
      return 'support';
    case 'pending':
      return gaveUp ? 'support' : 'pending';
    default:
      return null;
  }
};

/** "Every week is booked at your times" only when every line with picked
 * times was booked; otherwise the general next steps */
export const allTimesBooked = (lines: PaymentLine[]): boolean => {
  const withTimes = lines
    .map((line) => lineTimesWording(line))
    .filter((w) => w !== null);
  return withTimes.length > 0 && withTimes.every((w) => w === 'booked');
};

/** How often the return page asks about the payment */
export const POLL_MS = 2000;

/** How long the page waits for a settled payment's weekly times to be
 * booked, as the app does (2 minutes) */
export const TIMES_WAIT_MS = 2 * 60 * 1000;

/**
 * A line's weekly times are still being booked. A renewal's new weekly times
 * are booked just after the payment settles (Purchases::AfterFulfil, after
 * commit), so a fulfilled payment can still say "pending" for a moment. Only
 * a fulfilled payment: an unpaid one says "pending" too, and never books.
 */
export const timesStillBooking = (
  payment: Pick<Payment, 'status' | 'lines'> | undefined,
): boolean =>
  payment?.status === 'fulfilled' &&
  payment.lines.some((line) => line.times_status === 'pending');

/**
 * When the return page asks about the payment again: every POLL_MS until it
 * is final, then only while its times are still being booked and the page
 * has not given up on them (`gaveUp`, after TIMES_WAIT_MS).
 */
export const paymentPollDelay = (
  payment: Pick<Payment, 'status' | 'final' | 'lines'> | undefined,
  gaveUp: boolean,
): number | false => {
  if (!payment?.final) return POLL_MS;
  return timesStillBooking(payment) && !gaveUp ? POLL_MS : false;
};
