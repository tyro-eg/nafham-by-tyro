import { describe, expect, it } from 'vitest';
import { openingsState, tooFewTimes } from './no-room';

describe('openingsState', () => {
  it('calls the tutor full only on an answer with no free time', () => {
    expect(openingsState({ isSuccess: true, isError: false, data: [] })).toBe(
      'full',
    );
    expect(openingsState({ isSuccess: true, isError: false, data: [{}] })).toBe(
      'free',
    );
  });

  it('never takes a failed look for a full tutor', () => {
    expect(openingsState({ isSuccess: false, isError: true })).toBe('error');
  });

  it('waits while the look is under way', () => {
    expect(openingsState({ isSuccess: false, isError: false })).toBe('loading');
  });
});

describe('tooFewTimes', () => {
  it('is fewer free times than the times a week, but not none', () => {
    expect(tooFewTimes(1, 2)).toBe(true);
    expect(tooFewTimes(2, 2)).toBe(false);
    expect(tooFewTimes(3, 2)).toBe(false);
    expect(tooFewTimes(0, 2)).toBe(false);
  });
});
