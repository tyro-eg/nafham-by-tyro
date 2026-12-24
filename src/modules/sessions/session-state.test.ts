import { describe, expect, it } from 'vitest';
import type { SessionType } from '../../assets/types';
import { missedLabel, returnDay, sessionPhase } from './session-state';

const now = new Date('2026-12-24T10:00:00Z');
const cancelled = {
  id: 1,
  status: 'cancelled',
  start_time: '2026-12-28T10:00:00Z',
  end_time: '2026-12-28T11:00:00Z',
} as SessionType;

describe('a lesson the pause took off the calendar', () => {
  it('is paused, not cancelled', () => {
    const paused = {
      from: '2026-12-26',
      until: '2027-01-04',
      returns_on: '2027-01-05',
    };
    expect(sessionPhase({ ...cancelled, paused }, now)).toBe('paused');
    expect(sessionPhase({ ...cancelled, paused: null }, now)).toBe('cancelled');
    expect(sessionPhase(cancelled, now)).toBe('cancelled');
  });

  it('says the day they are back, whatever the time zone', () => {
    expect(returnDay('2027-01-05', 'en')).toMatch(/Tue.*5|5.*Tue/);
  });
});

describe('a lesson that is over and nobody closed', () => {
  it('waits for confirmation however old it is, never "missed"', () => {
    const over = (daysAgo: number, status: string) =>
      ({
        ...cancelled,
        status,
        start_time: new Date(+now - daysAgo * 864e5 - 36e5).toISOString(),
        end_time: new Date(+now - daysAgo * 864e5).toISOString(),
      }) as SessionType;
    for (const status of ['open', 'scheduled']) {
      for (const days of [0, 1, 4, 400]) {
        expect(sessionPhase(over(days, status), now)).toBe('awaiting');
      }
    }
    expect(sessionPhase(over(400, 'missed'), now)).toBe('missed');
  });

  it('is live until its end', () => {
    const live = {
      ...cancelled,
      status: 'open',
      start_time: '2026-12-24T09:30:00Z',
      end_time: '2026-12-24T10:30:00Z',
    } as SessionType;
    expect(sessionPhase(live, now)).toBe('live');
  });
});

describe('who missed a lesson', () => {
  const t = ((key: string, values?: { name: string }) =>
    [key.split('.').pop(), values?.name]
      .filter(Boolean)
      .join(' ')) as unknown as Parameters<typeof missedLabel>[2];
  const lesson = {
    ...cancelled,
    tutor: { id: 1, first_name: 'Sara' },
    student: { id: 2, first_name: 'Omar' },
  } as SessionType;

  it('names the student to the tutor, and says "you" to the student', () => {
    const missed = {
      ...lesson,
      status: 'missed',
      missed_by: 'student',
    } as const;
    expect(missedLabel(missed, 1, t)).toBe('MISSED_BY Omar');
    expect(missedLabel(missed, 2, t)).toBe('MISSED_BY_YOU');
  });

  it('is missed, not cancelled, when the tutor did not turn up', () => {
    const noShow = { ...lesson, missed_by: 'tutor' } as const;
    expect(sessionPhase(noShow, now)).toBe('missed');
    expect(missedLabel(noShow, 1, t)).toBe('MISSED_BY_YOU');
  });

  it('names nobody while it is not known', () => {
    const unknown = { ...lesson, status: 'missed', missed_by: null } as const;
    expect(missedLabel(unknown, 1, t)).toBe('MISSED');
  });
});
