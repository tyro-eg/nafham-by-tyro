import { describe, expect, it } from 'vitest';

import { countdown } from './countdown';

const now = new Date('2026-12-24T10:00:00Z');
const left = (iso: string) => countdown(new Date(iso), now);

describe('countdown', () => {
  it('splits the time left', () => {
    expect(left('2026-12-26T15:07:00Z')).toEqual({
      days: 2,
      hours: 5,
      minutes: 7,
    });
  });

  it('never says 0 while there is time left', () => {
    expect(left('2026-12-24T10:00:20Z').minutes).toBe(1);
  });

  it('stops at zero', () => {
    expect(left('2026-12-24T09:00:00Z')).toEqual({
      days: 0,
      hours: 0,
      minutes: 0,
    });
  });
});
