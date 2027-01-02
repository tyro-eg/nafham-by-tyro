import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { localParts, weeklyEntryDate } from './usual-times';
import {
  buildSwapPattern,
  groupByLocalDay,
  canUndo,
  firstChangeDay,
  lastChangeDay,
  suggestedChangeDay,
  initialSwapState,
  patternKey,
  overlaps,
  readyToSend,
  sameEntry,
  swapChoices,
  swapReducer,
} from './weekly-swap';

const entry = (wday: number, minute: number, duration = 60) => ({
  wday,
  minute_of_day: minute,
  duration_minutes: duration,
});

describe('swapping weekly times one at a time', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    // A Wednesday in December: Cairo is UTC+2
    vi.setSystemTime(new Date('2026-12-16T10:00:00Z'));
  });
  afterEach(() => vi.useRealTimers());

  it('sees overlaps inside a day and across the end of the week', () => {
    expect(overlaps(entry(1, 600), entry(1, 630))).toBe(true);
    expect(overlaps(entry(1, 630), entry(1, 600))).toBe(true);
    expect(overlaps(entry(1, 600), entry(1, 660))).toBe(false);
    expect(overlaps(entry(1, 600), entry(1, 600, 30))).toBe(true);
    // Saturday 23:30 for 60 min runs into Sunday 0:00
    expect(overlaps(entry(6, 1410), entry(0, 0, 30))).toBe(true);
    expect(overlaps(entry(0, 0, 30), entry(6, 1410))).toBe(true);
    expect(overlaps(entry(6, 1380), entry(0, 0))).toBe(false);
  });

  it('keeps every time it was not told to swap, so the hours stay the same', () => {
    const current = [entry(1, 600), entry(2, 780), entry(4, 900, 90)];
    expect(buildSwapPattern(current, {})).toEqual(current);
    expect(buildSwapPattern(current, { 1: entry(3, 960) })).toEqual([
      entry(1, 600),
      entry(3, 960),
      entry(4, 900, 90),
    ]);
  });

  it('offers open times of the same length, clear of the times kept', () => {
    const current = [entry(1, 600), entry(2, 780)];
    const openings = [
      entry(1, 600), // a current time
      entry(2, 780), // the row's own current time
      entry(1, 630), // overlaps Monday's kept time
      entry(3, 960, 90), // another length
      entry(3, 960),
      entry(4, 1080),
    ];
    expect(swapChoices(openings, current, {}, 1)).toEqual([
      entry(3, 960),
      entry(4, 1080),
    ]);
    // Monday's time already swapped to Wednesday 16:00: that is kept now
    expect(swapChoices(openings, current, { 0: entry(3, 960) }, 1)).toEqual([
      entry(1, 630),
      entry(4, 1080),
    ]);
    expect(swapChoices(openings, current, {}, 5)).toEqual([]);
  });

  it("groups by the viewer's day, Saturday first, earliest first", () => {
    const days = groupByLocalDay(
      [
        entry(1, 900),
        entry(6, 600),
        entry(1, 300),
        // Saturday 23:00 UTC is Sunday 1:00 AM in Cairo
        entry(6, 1380),
        entry(5, 600),
      ],
      'Africa/Cairo',
    );
    expect(days.map((day) => day.weekday)).toEqual([6, 0, 1, 5]);
    expect(days[2].items).toEqual([entry(1, 300), entry(1, 900)]);
    expect(days[1].items).toEqual([entry(6, 1380)]);
  });
});

// A small seeded random, so a failure can be replayed
const seeded = (seed: number) => () => {
  let t = (seed += 0x6d2b79f5);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

describe('the first day new times can start', () => {
  it("is 48 hours ahead on Cairo's calendar, wherever the phone is", () => {
    // Noon in Cairo
    expect(firstChangeDay(new Date('2026-12-20T10:00:00Z'))).toBe('2026-12-22');
    // 11 PM in London is already the 21st in Cairo: the phone's date + 2
    // (the 22nd) was refused
    expect(firstChangeDay(new Date('2026-12-20T23:00:00Z'))).toBe('2026-12-23');
    // 1 AM in Dubai is still the 20th in Cairo
    expect(firstChangeDay(new Date('2026-12-20T21:00:00Z'))).toBe('2026-12-22');
    // Egypt's summer clock (UTC+3): 00:30 on 11 July in Cairo
    expect(firstChangeDay(new Date('2027-07-10T21:30:00Z'))).toBe('2027-07-13');
  });

  it('suggests the first Saturday new times can start, and allows 90 days', () => {
    // Friday 1 January: the 3rd is the earliest, the 9th a whole week
    const friday = new Date('2027-01-01T12:00:00Z');
    expect(firstChangeDay(friday)).toBe('2027-01-03');
    expect(suggestedChangeDay(friday)).toBe('2027-01-09');
    // Thursday: the earliest day is a Saturday itself
    expect(suggestedChangeDay(new Date('2026-12-31T12:00:00Z'))).toBe(
      '2027-01-02',
    );
    expect(lastChangeDay(friday)).toBe('2027-04-01');
  });

  it('tells patterns apart whatever their order', () => {
    expect(patternKey([entry(1, 600), entry(2, 660)])).toBe(
      patternKey([entry(2, 660), entry(1, 600)]),
    );
    expect(patternKey([entry(1, 600)])).not.toBe(patternKey([entry(1, 630)]));
    expect(patternKey([entry(1, 600)])).not.toBe(
      patternKey([entry(1, 600, 90)]),
    );
  });
});

describe('the swap flow step by step', () => {
  it('opens the only time at once, and otherwise waits for Change', () => {
    expect(initialSwapState(1)).toEqual({ swaps: {}, editing: 0 });
    expect(initialSwapState(2)).toEqual({ swaps: {}, editing: null });
  });

  it('picks, cancels and undoes without losing other swaps', () => {
    const current = [entry(1, 600), entry(2, 600), entry(5, 600)];
    let state = initialSwapState(3);
    state = swapReducer(state, { type: 'change', index: 1 });
    expect(readyToSend(state)).toBe(false);
    state = swapReducer(state, {
      type: 'pick',
      index: 1,
      entry: { ...entry(3, 600), open_weeks: 4 } as never,
    });
    // Only the time is kept, not the opening's week counts
    expect(state).toEqual({ swaps: { 1: entry(3, 600) }, editing: null });
    expect(readyToSend(state)).toBe(true);

    state = swapReducer(state, { type: 'change', index: 2 });
    expect(readyToSend(state)).toBe(false);
    state = swapReducer(state, { type: 'cancel' });
    expect(state).toEqual({ swaps: { 1: entry(3, 600) }, editing: null });

    state = swapReducer(state, { type: 'change', index: 1 });
    state = swapReducer(state, { type: 'undo', index: 1, current });
    expect(state).toEqual({ swaps: {}, editing: null });
    expect(readyToSend(state)).toBe(false);
  });

  it('does not undo a swap whose old time another swap has taken since', () => {
    // Found by the stress test below: B moved away, A moved onto B's old
    // time, then undoing B would put two lessons at once
    const current = [entry(1, 600), entry(2, 600)];
    let state = initialSwapState(2);
    state = swapReducer(state, {
      type: 'pick',
      index: 1,
      entry: entry(4, 600),
    });
    state = swapReducer(state, {
      type: 'pick',
      index: 0,
      entry: entry(2, 630),
    });
    expect(canUndo(current, state.swaps, 1)).toBe(false);
    expect(swapReducer(state, { type: 'undo', index: 1, current })).toBe(state);
    expect(canUndo(current, state.swaps, 0)).toBe(true);
    expect(canUndo(current, state.swaps, 5)).toBe(false);
  });

  it('leaves out times the student is busy at', () => {
    const current = [entry(1, 600)];
    const openings = [
      { ...entry(2, 600), student_busy: 'Biology with Reem' },
      { ...entry(3, 600), student_busy: null },
    ];
    expect(swapChoices(openings, current, {}, 0)).toEqual([
      { ...entry(3, 600), student_busy: null },
    ]);
  });
});

describe('stress: any sequence of steps the flow allows', () => {
  const LENGTHS = [30, 60, 90, 120];
  const WEEK = 7 * 1440;
  const randomEntry = (rand: () => number) =>
    entry(
      Math.floor(rand() * 7),
      Math.floor(rand() * 48) * 30,
      LENGTHS[Math.floor(rand() * LENGTHS.length)],
    );

  // 1 to 10 current times that don't overlap, some near the week's edge;
  // mostly 1 to 3, as most courses have (imported ones go up to 9)
  const randomCurrent = (rand: () => number) => {
    const count =
      rand() < 0.7 ? 1 + Math.floor(rand() * 3) : 1 + Math.floor(rand() * 10);
    const out: ReturnType<typeof entry>[] = [];
    while (out.length < count) {
      const next =
        rand() < 0.2
          ? entry(6, 1320 + Math.floor(rand() * 4) * 30, 120)
          : randomEntry(rand);
      if (!out.some((e) => overlaps(e, next))) out.push(next);
    }
    return out;
  };

  it('always sends the same lengths, no overlaps, nothing busy, only real openings', () => {
    const rand = seeded(20261220);
    let sent = 0;
    for (let run = 0; run < 3000; run += 1) {
      const current = randomCurrent(rand);
      // As the server sends them: each time once
      const openings = [
        ...current, // the tutor's list can hold the current times
        ...Array.from({ length: 40 }, () => ({
          ...randomEntry(rand),
          student_busy: rand() < 0.15 ? 'Math with Reem' : null,
        })),
      ].filter(
        (opening, at, all) =>
          all.findIndex((other) => sameEntry(other, opening)) === at,
      );
      let state = initialSwapState(current.length);
      for (let step = 0; step < 12; step += 1) {
        const index = Math.floor(rand() * current.length);
        const roll = rand();
        if (state.editing === null) {
          state = swapReducer(
            state,
            roll < 0.2
              ? { type: 'undo', index, current }
              : { type: 'change', index },
          );
        } else if (roll < 0.1) {
          state = swapReducer(state, { type: 'cancel' });
        } else {
          const choices = swapChoices(
            openings,
            current,
            state.swaps,
            state.editing,
          );
          if (!choices.length) {
            state = swapReducer(state, { type: 'cancel' });
          } else {
            const chosen = choices[Math.floor(rand() * choices.length)];
            state = swapReducer(state, {
              type: 'pick',
              index: state.editing,
              entry: chosen,
            });
          }
        }

        const pattern = buildSwapPattern(current, state.swaps);
        const context = JSON.stringify({ run, step, current, state });
        // Same length per time: the hours a week never change
        expect(
          pattern.map((e) => e.duration_minutes),
          context,
        ).toEqual(current.map((e) => e.duration_minutes));
        pattern.forEach((a, i) =>
          pattern.slice(i + 1).forEach((b) => {
            expect(overlaps(a, b), context).toBe(false);
          }),
        );
        Object.values(state.swaps).forEach((swap) => {
          expect(Object.keys(swap).sort(), context).toEqual([
            'duration_minutes',
            'minute_of_day',
            'wday',
          ]);
          const source = openings.find((o) => sameEntry(o, swap));
          expect(source, context).toBeDefined();
          expect(
            source && 'student_busy' in source && source.student_busy,
          ).toBeFalsy();
          expect(
            current.some((c) => sameEntry(c, swap)),
            context,
          ).toBe(false);
        });
        pattern.forEach((e) => {
          expect(e.wday * 1440 + e.minute_of_day).toBeLessThan(WEEK);
        });
        if (readyToSend(state)) sent += 1;
      }
    }
    // The runs reached the send step plenty of times
    expect(sent).toBeGreaterThan(1000);
    // 3000 rounds: more than the usual 5 seconds on a busy computer
  }, 30_000);

  it("groups every time once, by the viewer's day, Saturday first, earliest first", () => {
    const rand = seeded(7);
    ['Africa/Cairo', 'Asia/Dubai', 'Europe/London', 'America/New_York'].forEach(
      (zone) => {
        for (let run = 0; run < 200; run += 1) {
          const list = Array.from({ length: 1 + Math.floor(rand() * 30) }, () =>
            randomEntry(rand),
          );
          const days = groupByLocalDay(list, zone);
          expect(days.flatMap((d) => d.items)).toHaveLength(list.length);
          const order = days.map((d) => (d.weekday + 1) % 7);
          expect(order).toEqual([...order].sort((a, b) => a - b));
          days.forEach((day) => {
            const minutes = day.items.map((item) => {
              const { weekday, minutes: m } = localParts(
                weeklyEntryDate(item),
                zone,
              );
              expect(weekday).toBe(day.weekday);
              return m;
            });
            expect(minutes).toEqual([...minutes].sort((a, b) => a - b));
          });
        }
      },
    );
  });
});
