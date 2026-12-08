import { describe, expect, it } from 'vitest';
import type { PaymentLine } from '../../hooks/usePayments';
import { allTimesBooked, lineTimesWording } from './return-lines';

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
    expect(lineTimesWording(line({ times_status: 'pending' }))).toBe(
      'pending',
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
