import { describe, expect, it } from 'vitest';
import { renewalHoldDays } from './renewal-hold';

describe('renewalHoldDays', () => {
  it('counts the days from the hold’s own dates', () => {
    expect(
      renewalHoldDays({
        starts_at: '2026-12-01T10:00:00Z',
        expires_at: '2026-12-15T10:00:00Z',
      }),
    ).toBe(14);
    // Stretched by a pause
    expect(
      renewalHoldDays({
        starts_at: '2026-12-01T10:00:00Z',
        expires_at: '2026-12-22T10:00:00Z',
      }),
    ).toBe(21);
  });

  it('rounds over a clock change', () => {
    expect(
      renewalHoldDays({
        starts_at: '2027-04-20T10:00:00+02:00',
        expires_at: '2027-05-04T10:00:00+03:00',
      }),
    ).toBe(14);
  });
});
