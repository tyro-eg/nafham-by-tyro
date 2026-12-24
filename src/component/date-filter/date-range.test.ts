import { describe, expect, it } from 'vitest';

import { presetOf, presetRange, rangeMoments, readRange } from './date-range';

// A Thursday
const today = new Date(2026, 11, 24, 12);

describe('date filter', () => {
  it('knows its weeks (Sunday to Saturday) and months', () => {
    expect(presetRange('today', today)).toEqual({
      from: '2026-12-24',
      to: '2026-12-24',
    });
    expect(presetRange('next_week', today)).toEqual({
      from: '2026-12-27',
      to: '2027-01-02',
    });
    expect(presetRange('last_month', new Date(2026, 2, 31))).toEqual({
      from: '2026-02-01',
      to: '2026-02-28',
    });
  });

  it('names a range that is a preset, and no other', () => {
    expect(presetOf({ from: '2026-12-20', to: '2026-12-26' }, today)).toBe(
      'this_week',
    );
    expect(presetOf({ from: '2026-12-20' }, today)).toBeUndefined();
    expect(presetOf({}, today)).toBeUndefined();
  });

  it('reads the address and drops what is not a day', () => {
    const read = (query: string) => readRange(new URLSearchParams(query));
    expect(read('from=2026-12-01&to=2026-12-05')).toEqual({
      from: '2026-12-01',
      to: '2026-12-05',
    });
    expect(read('from=2026-13-40&to=soon')).toEqual({});
  });

  it('includes the whole last day', () => {
    expect(rangeMoments({ from: '2026-12-24', to: '2026-12-24' })).toEqual({
      starts_from: new Date(2026, 11, 24).toISOString(),
      starts_before: new Date(2026, 11, 25).toISOString(),
    });
    expect(rangeMoments({})).toEqual({});
  });
});
