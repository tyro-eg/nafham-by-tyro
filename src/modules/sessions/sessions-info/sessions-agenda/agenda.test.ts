import { describe, expect, it } from 'vitest';

import { agendaWeeks, relative } from './agenda';

// A Thursday
const now = new Date(2026, 11, 24, 12);
const at = (month: number, day: number, hour: number, year = 2026) => ({
  id: day * 100 + hour,
  start_time: new Date(year, month - 1, day, hour).toISOString(),
});
const shape = (sessions: ReturnType<typeof at>[]) =>
  agendaWeeks(sessions, now).map((week) => [
    week.offset,
    week.count,
    week.days.map((d) => [d.offset, d.sessions.map((s) => s.id)]),
  ]);

describe('agendaWeeks', () => {
  it('groups by week, Sunday to Saturday, then by day', () => {
    expect(
      shape([
        at(12, 24, 15),
        at(12, 26, 17),
        at(12, 27, 9),
        at(1, 5, 17, 2027),
      ]),
    ).toEqual([
      [
        0,
        2,
        [
          [0, [2415]],
          [2, [2617]],
        ],
      ],
      [1, 1, [[3, [2709]]]],
      [2, 1, [[12, [517]]]],
    ]);
  });

  it('puts a day in clock order whatever order the server gave', () => {
    expect(shape([at(12, 26, 17), at(12, 26, 9)])).toEqual([
      [0, 2, [[2, [2609, 2617]]]],
    ]);
  });

  it('runs backward once every session is over', () => {
    expect(shape([at(12, 21, 10), at(12, 23, 10), at(12, 18, 10)])).toEqual([
      [
        0,
        2,
        [
          [-1, [2310]],
          [-3, [2110]],
        ],
      ],
      [-1, 1, [[-6, [1810]]]],
    ]);
  });

  it('runs a past week backward even with a session still to come', () => {
    expect(shape([at(12, 28, 10), at(12, 17, 10), at(12, 15, 10)])).toEqual([
      [1, 1, [[4, [2810]]]],
      [
        -1,
        2,
        [
          [-7, [1710]],
          [-9, [1510]],
        ],
      ],
    ]);
  });

  it('is empty without sessions', () => {
    expect(agendaWeeks([], now)).toEqual([]);
  });
});

describe('relative', () => {
  it('reads as a heading', () => {
    expect(relative(0, 'week', 'en')).toBe('This week');
    expect(relative(1, 'day', 'en')).toBe('Tomorrow');
    expect(relative(2, 'week', 'en')).toBe('In 2 weeks');
  });
});
