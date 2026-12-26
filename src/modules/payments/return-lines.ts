import type { Payment, PaymentLine } from '../../hooks/usePayments';

/**
 * What the return page says about a bought line's weekly times, from what
 * the backend reports (`times_status`), never from the basket that was sent:
 * - booked: the times are booked every week
 * - support: some or none could be booked; support will be in touch
 * - pending: the tutor was asked for them (26 Dec 2026); nothing is booked
 *   until they, or our team, accept
 * - null: no times were picked (or an older backend): the plain line
 */
export type LineTimesWording = 'booked' | 'support' | 'pending' | null;

export const lineTimesWording = (line: PaymentLine): LineTimesWording => {
  switch (line.times_status) {
    case 'booked':
      return 'booked';
    case 'partly_booked':
    case 'not_booked':
      return 'support';
    case 'pending':
      return 'pending';
    default:
      return null;
  }
};

/** The next steps to show: every line with picked times booked, or asked
 * for; otherwise (support has some, or none were picked) the general ones */
export const timesNextSteps = (
  lines: PaymentLine[],
): 'booked' | 'pending' | null => {
  const wordings = new Set(
    lines.map((line) => lineTimesWording(line)).filter((w) => w !== null),
  );
  if (wordings.size !== 1) return null;
  const [only] = wordings;
  return only === 'support' ? null : only;
};

/** How often the return page asks about the payment */
export const POLL_MS = 2000;

/** When the return page asks about the payment again: every POLL_MS until
 * it is final */
export const paymentPollDelay = (
  payment: Pick<Payment, 'final'> | undefined,
): number | false => (payment?.final ? false : POLL_MS);
