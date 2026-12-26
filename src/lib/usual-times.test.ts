import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  sortUsualTimes,
  usualTimeLabel,
  usualTimesLabel,
  weeklyEntryDate,
} from './usual-times';

const minutes = (count: number) => `${count} min`;
const entry = (wday: number, minute: number, duration = 60) => ({
  wday,
  minute_of_day: minute,
  duration_minutes: duration,
});

describe('usual weekly times (UTC entries)', () => {
  // A Wednesday in November: Cairo is UTC+2
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-11-04T10:00:00Z'));
  });
  afterEach(() => vi.useRealTimers());

  it('places an entry on the current week in UTC', () => {
    expect(weeklyEntryDate(entry(2, 16 * 60)).toISOString()).toBe(
      '2026-11-03T16:00:00.000Z',
    );
    expect(
      weeklyEntryDate(entry(0, 0), new Date('2027-07-10T23:59:00Z')),
    ).toEqual(new Date('2027-07-04T00:00:00Z'));
  });

  it('reads a summer week with the summer clock, as the backend sends it', () => {
    // In July Cairo is UTC+3: the backend sends a 6:00 PM Cairo lesson as 15:00 UTC
    vi.setSystemTime(new Date('2027-07-07T10:00:00Z'));
    expect(usualTimeLabel(entry(0, 15 * 60), 'en-US', 'Africa/Cairo')).toBe(
      'Sun 6:00 PM',
    );
    expect(usualTimeLabel(entry(0, 15 * 60), 'en-US', 'Europe/London')).toBe(
      'Sun 4:00 PM',
    );
  });

  it('reads a UTC time in the viewer’s zone, moving the day when it crosses midnight', () => {
    // Saturday 23:00 UTC is Sunday 1:00 AM in Cairo (UTC+2 in November)
    expect(usualTimeLabel(entry(6, 23 * 60), 'en-US', 'Africa/Cairo')).toBe(
      'Sun 1:00 AM',
    );
    expect(usualTimeLabel(entry(0, 16 * 60), 'en-US', 'UTC')).toBe(
      'Sun 4:00 PM',
    );
  });

  it('sorts in the viewer’s week, Sunday first', () => {
    const saturdayLateUtc = entry(6, 23 * 60);
    const tuesday = entry(2, 16 * 60);
    expect(sortUsualTimes([tuesday, saturdayLateUtc], 'Africa/Cairo')).toEqual([
      saturdayLateUtc,
      tuesday,
    ]);
    expect(sortUsualTimes([saturdayLateUtc, tuesday], 'UTC')).toEqual([
      tuesday,
      saturdayLateUtc,
    ]);
  });

  it('labels every time with the shared lesson length', () => {
    expect(
      usualTimesLabel(
        [entry(2, 16 * 60), entry(0, 16 * 60)],
        'en-US',
        minutes,
        'Africa/Cairo',
      ),
    ).toBe('Sun 6:00 PM · Tue 6:00 PM (60 min)');
  });

  it('gives each its own length when the lessons differ, and is empty for none', () => {
    expect(
      usualTimesLabel(
        [entry(0, 600, 60), entry(1, 600, 90)],
        'en-US',
        minutes,
        'UTC',
      ),
    ).toBe('Sun 10:00 AM (60 min) · Mon 10:00 AM (90 min)');
    expect(usualTimesLabel([], 'en-US', minutes)).toBe('');
    expect(usualTimesLabel(undefined, 'en-US', minutes)).toBe('');
  });
});
