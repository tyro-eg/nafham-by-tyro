import { describe, expect, it } from 'vitest';

import { isLateOffer } from './late-offer';

const now = new Date('2026-12-19T12:00:00Z');
const inMinutes = (m: number) =>
  new Date(now.getTime() + m * 60000).toISOString();

describe('isLateOffer', () => {
  it('a waiting request past its answer-by time is late', () => {
    expect(
      isLateOffer({ status: 'pending', expires_at: inMinutes(-1) }, now),
    ).toBe(true);
    expect(
      isLateOffer({ status: 'pending', expires_at: inMinutes(0) }, now),
    ).toBe(true);
  });

  it('one still within its time, answered, or without a time is not', () => {
    expect(
      isLateOffer({ status: 'pending', expires_at: inMinutes(5) }, now),
    ).toBe(false);
    expect(
      isLateOffer({ status: 'expired', expires_at: inMinutes(-5) }, now),
    ).toBe(false);
    expect(isLateOffer({ status: 'pending', expires_at: null }, now)).toBe(
      false,
    );
    expect(isLateOffer({ status: 'pending', expires_at: 'soon' }, now)).toBe(
      false,
    );
  });
});
