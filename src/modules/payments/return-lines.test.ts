import { describe, expect, it } from 'vitest';
import type { Payment, PaymentLine } from '../../hooks/usePayments';
import {
  allTimesBooked,
  lineTimesWording,
  paymentPollDelay,
  POLL_MS,
  timesStillBooking,
} from './return-lines';

const line = (over: Partial<PaymentLine> = {}): PaymentLine => ({
  id: 1,
  student_id: 1,
  student_first_name: 'Sara',
  course_name: 'IGCSE - Year 10 - Mathematics',
  tutor_name: 'Mona',
  hours: 8,
  price: 800,
  kind: 'new_package',
  package_id: 5,
  ...over,
});
const sun4 = { wday: 0, minute_of_day: 14 * 60, duration_minutes: 60 };

describe('lineTimesWording: what the backend says became of the times', () => {
  it('says booked only when the backend booked them', () => {
    expect(
      lineTimesWording(line({ picked_times: [sun4], times_status: 'booked' })),
    ).toBe('booked');
  });

  it('hands partly booked and unbooked times to support', () => {
    expect(lineTimesWording(line({ times_status: 'partly_booked' }))).toBe(
      'support',
    );
    expect(lineTimesWording(line({ times_status: 'not_booked' }))).toBe(
      'support',
    );
  });

  it('says the times are being booked while pending', () => {
    expect(lineTimesWording(line({ times_status: 'pending' }))).toBe('pending');
  });

  it('hands still-pending times to support once the page gave up', () => {
    expect(lineTimesWording(line({ times_status: 'pending' }), true)).toBe(
      'support',
    );
    expect(lineTimesWording(line({ times_status: 'booked' }), true)).toBe(
      'booked',
    );
  });

  it('says nothing about times when none were picked', () => {
    expect(lineTimesWording(line({ times_status: null }))).toBeNull();
    expect(lineTimesWording(line())).toBeNull();
  });
});

describe('allTimesBooked', () => {
  it('only when every line with times was booked', () => {
    expect(
      allTimesBooked([
        line({ times_status: 'booked' }),
        line({ kind: 'top_up', times_status: null }),
      ]),
    ).toBe(true);
    expect(
      allTimesBooked([
        line({ times_status: 'booked' }),
        line({ times_status: 'not_booked' }),
      ]),
    ).toBe(false);
    expect(allTimesBooked([line({ times_status: 'pending' })])).toBe(false);
    expect(allTimesBooked([line()])).toBe(false);
  });
});

type Polled = Pick<Payment, 'status' | 'final' | 'lines'>;
const paid = (over: Partial<Polled> = {}): Polled => ({
  status: 'fulfilled',
  final: true,
  lines: [line({ times_status: 'booked' })],
  ...over,
});

describe('timesStillBooking', () => {
  it('while a fulfilled payment has a line still pending', () => {
    expect(
      timesStillBooking(
        paid({
          lines: [
            line({ times_status: 'booked' }),
            line({ times_status: 'pending' }),
          ],
        }),
      ),
    ).toBe(true);
    expect(timesStillBooking(paid())).toBe(false);
    expect(timesStillBooking(undefined)).toBe(false);
  });

  it('never for a payment that took no money (its lines say pending too)', () => {
    expect(
      timesStillBooking(
        paid({
          status: 'cancelled',
          lines: [line({ times_status: 'pending' })],
        }),
      ),
    ).toBe(false);
  });
});

describe('paymentPollDelay', () => {
  it('asks until the payment is final', () => {
    expect(paymentPollDelay(undefined, false)).toBe(POLL_MS);
    expect(
      paymentPollDelay(paid({ status: 'paid', final: false }), false),
    ).toBe(POLL_MS);
  });

  it('stops once final with every time settled', () => {
    expect(paymentPollDelay(paid(), false)).toBe(false);
    expect(paymentPollDelay(paid({ status: 'expired' }), false)).toBe(false);
  });

  it('keeps asking while a renewal is still booking its times', () => {
    const booking = paid({ lines: [line({ times_status: 'pending' })] });
    expect(paymentPollDelay(booking, false)).toBe(POLL_MS);
  });

  it('stops once the page gave up waiting for the times', () => {
    const booking = paid({ lines: [line({ times_status: 'pending' })] });
    expect(paymentPollDelay(booking, true)).toBe(false);
  });
});
