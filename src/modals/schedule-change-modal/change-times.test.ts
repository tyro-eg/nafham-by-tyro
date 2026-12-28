import { describe, expect, it } from 'vitest';

import {
  changeProblem,
  currentTimes,
  hoursChange,
  mostTimes,
  openingLength,
  timesToPick,
} from './change-times';
import type { ChangeOpening } from '../../hooks/useScheduleChanges';

const time = (wday: number, hour: number, minutes = 60) => ({
  wday,
  minute_of_day: hour * 60,
  duration_minutes: minutes,
});
const opening = (
  wday: number,
  hour: number,
  max: number,
  busy: string | null = null,
): ChangeOpening => ({
  ...time(wday, hour, 30),
  max_minutes: max,
  open_weeks: 4,
  published_weeks: 4,
  held_for_student: false,
  student_busy: busy,
});

describe('changing weekly times', () => {
  it('starts from the current times, on this week', () => {
    const [first] = currentTimes([time(1, 14, 240)]);
    expect(first.duration_minutes).toBe(240);
    expect(new Date(first.next_start).getUTCDay()).toBe(1);
    expect(new Date(first.next_start).getUTCHours()).toBe(14);
  });

  it('asks for hour openings, or shorter ones when the course has them', () => {
    expect(openingLength([])).toBe(60);
    expect(openingLength([time(1, 14, 240)])).toBe(60);
    expect(openingLength([time(1, 14, 240), time(3, 14, 30)])).toBe(30);
  });

  it('leaves out the times the student is busy, and picks an hour or what fits', () => {
    const list = timesToPick(
      [opening(1, 14, 120), opening(2, 14, 30), opening(3, 14, 90, 'Biology')],
      [],
    );
    expect(list.map((o) => [o.wday, o.duration_minutes])).toEqual([
      [1, 60],
      [2, 30],
    ]);
  });

  it('always offers the current times, at their own length at least', () => {
    const list = timesToPick(
      [opening(1, 14, 60)],
      [time(1, 14, 90), time(4, 10, 240)],
    );
    expect(list.map((o) => [o.wday, o.max_minutes])).toEqual([
      [1, 90],
      [4, 240],
    ]);
  });

  it('can go with any lengths and days, once something changes', () => {
    const now = [time(1, 14, 240), time(3, 14, 30)];
    expect(changeProblem([], now)).toBe('empty');
    expect(changeProblem([now[1], now[0]], now)).toBe('same');
    expect(changeProblem([time(1, 14, 240)], now)).toBeNull();
    expect(changeProblem([time(1, 14, 180), time(3, 14, 90)], now)).toBeNull();
    expect(changeProblem([time(1, 14)], [])).toBeNull();
  });

  it('says when the hours a week go up or down', () => {
    const now = [time(1, 14, 120), time(3, 14)];
    expect(hoursChange([time(1, 14, 60), time(3, 14)], now)).toBe('FEWER');
    expect(hoursChange([...now, time(4, 14)], now)).toBe('MORE');
    expect(hoursChange([time(1, 14, 180)], now)).toBeNull();
    expect(hoursChange([], now)).toBeNull();
    expect(hoursChange(now, [])).toBeNull();
  });

  it('allows five times, or as many as the course has', () => {
    expect(mostTimes([time(1, 14)])).toBe(5);
    expect(mostTimes(Array.from({ length: 7 }, (_, i) => time(i, 14)))).toBe(7);
  });
});
