import type { PaymentLine } from '../../hooks/usePayments';

/**
 * What the return page says about a bought line's weekly times, from what
 * the backend reports (`times_status`), never from the basket that was sent:
 * - booked: the times are booked every week
 * - support: some or none could be booked; support will be in touch
 * - pending: the times are being booked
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

/** "Every week is booked at your times" only when every line with picked
 * times was booked; otherwise the general next steps */
export const allTimesBooked = (lines: PaymentLine[]): boolean => {
  const withTimes = lines.map(lineTimesWording).filter((w) => w !== null);
  return withTimes.length > 0 && withTimes.every((w) => w === 'booked');
};
