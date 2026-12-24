import { describe, expect, it } from 'vitest';

import { profileSteps, videoIdOf } from './my-profile.utils';

const done = (...args: Parameters<typeof profileSteps>) =>
  profileSteps(...args)
    .filter((step) => step.done)
    .map((step) => step.key);

describe("what a tutor's profile still needs", () => {
  it('an empty profile needs everything', () => {
    expect(done({}, false)).toEqual([]);
    expect(done({ avatar: '', bio: '  ', video_url: null }, false)).toEqual([]);
  });

  it('a placeholder picture and a broken video are not done', () => {
    expect(
      done(
        { avatar: '/img/dummy-img.png', bio: 'Hi', video_url: 'error' },
        true,
      ),
    ).toEqual(['ABOUT', 'TIMES']);
  });

  it('a full profile needs nothing', () => {
    expect(
      done({ avatar: '/a.webp', bio: 'Hi', video_url: 'abcdefghijk' }, true),
    ).toHaveLength(4);
  });

  it('reads the saved video id', () => {
    expect(videoIdOf(' abcdefghijk ')).toBe('abcdefghijk');
    expect(videoIdOf('error')).toBeNull();
    expect(videoIdOf(undefined)).toBeNull();
  });
});
