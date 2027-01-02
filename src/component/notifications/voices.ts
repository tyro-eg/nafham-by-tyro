/**
 * Which sound each kind of notification makes, the most important first.
 * Several at once make one sound, the first of this list (Nafham System's
 * rule too).
 */
export const VOICES = [
  'urgent',
  'request',
  'trial',
  'cancellation',
  'student',
  'rate',
  'payment',
  'homework',
  'report',
  'pause',
] as const;

export type Voice = (typeof VOICES)[number];

/** The kinds only one side gets: the other's list of sounds leaves them out */
const TUTORS_ONLY: Voice[] = ['rate'];
const FAMILIES_ONLY: Voice[] = ['payment'];

export const voicesFor = (isTutor: boolean): Voice[] => {
  const others = isTutor ? FAMILIES_ONLY : TUTORS_ONLY;
  return VOICES.filter((voice) => !others.includes(voice));
};

/** A family's new tutor sounds like a tutor's new student, and files like homework */
const ALIKE: Record<string, Voice> = { tutor: 'student', material: 'homework' };

/** Moved sessions and weekly times sound alike, and so does a kind not known here */
export const voiceOf = ({ category }: { category: string }): Voice =>
  ALIKE[category] ?? VOICES.find((voice) => voice === category) ?? 'request';

export const voiceOfAll = (
  items: { category: string }[],
): Voice | undefined => {
  const voices = new Set(items.map(voiceOf));
  return VOICES.find((voice) => voices.has(voice));
};

/** The ones with the most important sound first, otherwise as they were */
export const byVoice = <T extends { category: string }>(items: T[]): T[] =>
  [...items].sort(
    (a, b) => VOICES.indexOf(voiceOf(a)) - VOICES.indexOf(voiceOf(b)),
  );

/** A burst makes one sound: the next one waits this long */
const GAP_MS = 4000;

/** `last` in the future means the computer's clock was put back: don't stay silent */
export const mayRing = (last: number, now: number): boolean =>
  now - last >= GAP_MS || now < last;
