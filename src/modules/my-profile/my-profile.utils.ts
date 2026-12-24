/** What families look for on a tutor's profile */
export type ProfileStep = 'PICTURE' | 'ABOUT' | 'VIDEO' | 'TIMES';

interface Completeness {
  avatar?: string | null;
  bio?: string | null;
  video_url?: string | null;
}

const filled = (value?: string | null) => !!value?.trim();

/** A saved YouTube id; old saves of a bad link hold the word "error" */
export const videoIdOf = (value?: string | null): string | null =>
  filled(value) && !value!.includes('error') ? value!.trim() : null;

/** Each step and whether it is done, in the order the page lists them */
export const profileSteps = (
  profile: Completeness,
  hasOpenTimes: boolean,
): { key: ProfileStep; done: boolean }[] => [
  {
    key: 'PICTURE',
    done: filled(profile.avatar) && !profile.avatar!.includes('dummy-img'),
  },
  { key: 'ABOUT', done: filled(profile.bio) },
  { key: 'VIDEO', done: videoIdOf(profile.video_url) !== null },
  { key: 'TIMES', done: hasOpenTimes },
];
