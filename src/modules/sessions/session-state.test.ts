import { describe, expect, it } from 'vitest';
import type { SessionType } from '../../assets/types';
import { returnDay, sessionPhase } from './session-state';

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
