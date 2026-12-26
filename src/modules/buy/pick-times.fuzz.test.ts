import { describe, expect, it } from 'vitest';

import {
  LENGTH_STEP,
  changeLength,
  longestOf,
  openingKey,
  openingsOverlap,
  toPattern,
  togglePick,
  weeklyHoursPicked,
  type TutorOpening,
} from './pick-times';

/** A repeatable random number, 0 to n - 1 */
const dice = (seed: number) => {
  let state = seed;
  return (n: number) => {
    state = (state * 1103515245 + 12345) % 2147483648;
    return Math.floor((state / 2147483648) * n);
  };
};

/**
 * Hundreds of random presses on the picker (26 Dec 2026): whatever is
 * pressed, what is picked is something the server takes.
 */
describe('picking weekly times, pressed at random', () => {
  it('never overlaps, runs past the opening or passes the count', () => {
    for (let seed = 1; seed <= 300; seed += 1) {
      const roll = dice(seed);
      const start = Date.parse('2026-12-27T00:00:00Z');
      const openings: TutorOpening[] = Array.from({ length: 40 }, () => {
        const wday = roll(7);
        const minute = roll(48) * 30;
        const longest = (1 + roll(12)) * 30;
        return {
          wday,
          minute_of_day: minute,
          duration_minutes: 60,
          max_minutes: longest,
          next_start: new Date(
            start + (wday * 1440 + minute) * 60_000,
          ).toISOString(),
        };
      }).filter(
        (item, i, all) =>
          all.findIndex((o) => openingKey(o) === openingKey(item)) === i,
      );
      const required = 1 + roll(5);
      let picked: TutorOpening[] = [];
      for (let press = 0; press < 60; press += 1) {
        const before = JSON.stringify(picked);
        const was = picked;
        const time = picked[roll(picked.length || 1)];
        if (time && roll(3) > 0) {
          const step = roll(2) ? LENGTH_STEP : -LENGTH_STEP;
          picked = changeLength(picked, time, step) ?? picked;
        } else {
          picked = togglePick(
            picked,
            openings[roll(openings.length)],
            required,
          );
        }
        expect(JSON.stringify(was)).toBe(before); // the old list is left alone

        const said = `seed ${seed}, press ${press}`;
        expect(picked.length, said).toBeLessThanOrEqual(required);
        picked.forEach((item, i) => {
          expect(item.duration_minutes, said).toBeGreaterThanOrEqual(30);
          expect(item.duration_minutes, said).toBeLessThanOrEqual(
            longestOf(item),
          );
          picked.slice(i + 1).forEach((other) => {
            expect(openingsOverlap(item, other), said).toBe(false);
          });
        });
      }
      expect(toPattern(picked)).toHaveLength(picked.length);
      expect(weeklyHoursPicked(picked) * 2).toBe(
        Math.round(weeklyHoursPicked(picked) * 2),
      );
    }
  });
});
