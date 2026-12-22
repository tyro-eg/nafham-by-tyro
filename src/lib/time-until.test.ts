import { describe, expect, it } from 'vitest';
import { timeUntil } from './time-until';

const now = new Date('2026-12-22T10:00:00Z');
const until = (iso: string) => timeUntil(new Date(iso), now);

describe('how long until a session', () => {
  it('rounds to the nearest day, hour or minute', () => {
    expect(until('2026-12-28T06:00:00Z')).toEqual({ unit: 'DAYS', count: 6 });
    expect(until('2026-12-22T13:20:00Z')).toEqual({ unit: 'HOURS', count: 3 });
    expect(until('2026-12-22T10:45:00Z')).toEqual({
      unit: 'MINUTES',
      count: 45,
    });
  });

  it('never says 24 hours or a time below zero', () => {
    expect(until('2026-12-23T09:50:00Z')).toEqual({ unit: 'DAYS', count: 1 });
    expect(until('2026-12-22T09:00:00Z')).toEqual({
      unit: 'MINUTES',
      count: 0,
    });
  });
});
