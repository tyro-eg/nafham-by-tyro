import { describe, expect, it } from 'vitest';
import type { PaymentLine } from '../../hooks/usePayments';
import {
  lineTimesWording,
  paymentPollDelay,
  POLL_MS,
  timesNextSteps,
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

  it('says the tutor was asked while pending, however long it takes', () => {
    expect(lineTimesWording(line({ times_status: 'pending' }))).toBe('pending');
  });

  it('says nothing about times when none were picked', () => {
    expect(lineTimesWording(line({ times_status: null }))).toBeNull();
    expect(lineTimesWording(line())).toBeNull();
  });
});

describe('timesNextSteps', () => {
  it('booked, or asked for, only when every line with times is', () => {
    const booked = line({ times_status: 'booked' });
    const pending = line({ times_status: 'pending' });
    const plain = line({ kind: 'top_up', times_status: null });
    expect(timesNextSteps([booked, plain])).toBe('booked');
    expect(timesNextSteps([pending, plain])).toBe('pending');
    expect(timesNextSteps([booked, pending])).toBeNull();
    expect(
      timesNextSteps([pending, line({ times_status: 'not_booked' })]),
    ).toBeNull();
    expect(
      timesNextSteps([line({ times_status: 'partly_booked' })]),
    ).toBeNull();
    expect(timesNextSteps([plain])).toBeNull();
  });
});

describe('paymentPollDelay', () => {
  it('asks until the payment is final, not until the tutor answers', () => {
    expect(paymentPollDelay(undefined)).toBe(POLL_MS);
    expect(paymentPollDelay({ final: false })).toBe(POLL_MS);
    expect(paymentPollDelay({ final: true })).toBe(false);
  });
});
