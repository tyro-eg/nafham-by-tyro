import { describe, expect, it } from 'vitest';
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
  it('places an entry on the reference week in UTC', () => {
    expect(weeklyEntryDate(entry(2, 16 * 60)).toISOString()).toBe(
      '2026-11-03T16:00:00.000Z',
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

  it('leaves the length out when the lessons differ, and is empty for none', () => {
    expect(
      usualTimesLabel(
        [entry(0, 600, 60), entry(1, 600, 90)],
        'en-US',
        minutes,
        'UTC',
      ),
    ).toBe('Sun 10:00 AM · Mon 10:00 AM');
    expect(usualTimesLabel([], 'en-US', minutes)).toBe('');
    expect(usualTimesLabel(undefined, 'en-US', minutes)).toBe('');
  });
});
