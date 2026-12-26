import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  basketTotals,
  clearDraft,
  courseKey,
  draftAfterCheckout,
  draftFrom,
  emptyDraft,
  loadDraft,
  openDraftAfterCheckout,
  reconcileTimes,
  reopenLineTimes,
  saveDraft,
  settleCheckout,
  timesRequired,
  toCheckoutLine,
  type BasketLine,
  type BuyDraft,
  offerSavingCents,
  withHours,
  withLine,
  fieldNameKey,
  runningPackageFor,
  sameFieldLine,
  takenReason,
  weeklyOverlap,
} from './buy.types';
import { blockedStorage, memoryStorage } from '../../test/memory-storage';
import { pickedTimesRefused } from '../../hooks/usePayments';

const line = (overrides: Partial<BasketLine> = {}): BasketLine => ({
  key: overrides.key ?? 'k',
  studentId: 1,
  studentName: 'Omar',
  courseId: 10,
  courseName: 'IGCSE - Year 10 - Mathematics',
  choice: { kind: 'tutor', tutorId: 5, tutorName: 'Mona' },
  hours: 8,
  price: 880,
  vat: 0,
  floorPrice: 500,
  schedule: { days: [], windows: [], time_zone: 'Asia/Dubai' },
  ...overrides,
});

describe('courseKey', () => {
  it('ignores the curriculum, the level and the board, as the server does', () => {
    expect(courseKey('IGCSE - Year 10 - Mathematics')).toBe(
      courseKey('IGCSE A Level - Year 10 - Mathematics (Edexcel)'),
    );
    expect(courseKey('IGCSE - Year 10 - Mathematics')).not.toBe(
      courseKey('IGCSE - Year 11 - Mathematics'),
    );
    expect(courseKey('IGCSE - Year 10 - Physics')).not.toBe(
      courseKey('IGCSE - Year 10 - Mathematics'),
    );
  });
});

describe('basketTotals', () => {
  it('adds VAT on the subtotal, rounded to the cent like the server', () => {
    const totals = basketTotals([line({ price: 1675 })], true, 5);
    expect(totals.subtotalCents).toBe(167_500);
    expect(totals.vatCents).toBe(8_375);
    expect(totals.totalCents).toBe(175_875);
  });

  it('takes nothing off for four or more subjects (no family discount)', () => {
    const lines = ['a', 'b', 'c', 'd'].map((key) => line({ key }));
    const totals = basketTotals(lines, false, 5);
    expect(totals.subtotalCents).toBe(4 * 88_000);
    expect(totals.totalCents).toBe(4 * 88_000);
  });
});

describe('toCheckoutLine', () => {
  it('sends a renewal by package, a tutor line with its schedule, a match with the times required', () => {
    expect(
      toCheckoutLine(
        line({ choice: { kind: 'renewal', packageId: 9, tutorName: 'Mona' } }),
      ),
    ).toEqual({ package_id: 9, hours: 8, basis: 'list' });

    const withTimes = line({
      schedule: {
        days: ['sun'],
        windows: ['evening'],
        time_zone: 'Asia/Dubai',
      },
      examBoardId: 2,
    });
    expect(toCheckoutLine(withTimes)).toEqual({
      student_id: 1,
      grade_subject_id: 10,
      tutor_id: 5,
      hours: 8,
      exam_board_id: 2,
      schedule: withTimes.schedule,
    });
    // An empty schedule is left out for a tutor line
    expect(toCheckoutLine(line())).not.toHaveProperty('schedule');

    const match = toCheckoutLine(line({ choice: { kind: 'match' } }));
    expect(match).toMatchObject({
      match: true,
      student_id: 1,
      grade_subject_id: 10,
    });
  });
});

describe('picked weekly times', () => {
  const sun4 = {
    wday: 0,
    minute_of_day: 960,
    duration_minutes: 60,
    next_start: '2026-12-06T16:00:00+02:00',
  };
  const tue5 = {
    wday: 2,
    minute_of_day: 1020,
    duration_minutes: 45,
    next_start: '2026-12-08T17:00:00+02:00',
  };

  it('sends them as the tutor line pattern, without next_start', () => {
    expect(toCheckoutLine(line({ times: [tue5, sun4] }))).toMatchObject({
      tutor_id: 5,
      pattern: [
        { wday: 0, minute_of_day: 960, duration_minutes: 60 },
        { wday: 2, minute_of_day: 1020, duration_minutes: 45 },
      ],
    });
    expect(toCheckoutLine(line())).not.toHaveProperty('pattern');
    expect(toCheckoutLine(line({ times: [] }))).not.toHaveProperty('pattern');
    // A match never carries times
    expect(
      toCheckoutLine(line({ choice: { kind: 'match' }, times: [sun4] })),
    ).not.toHaveProperty('pattern');
  });

  it('keeps them with the same tutor and range, drops them otherwise', () => {
    const prev: BuyDraft = {
      ...emptyDraft(),
      courseId: 10,
      choice: { kind: 'tutor', tutorId: 5, tutorName: 'Mona' },
      times: [sun4],
    };
    expect(reconcileTimes(prev, { ...prev, hours: 12 }).times).toEqual([sun4]);
    expect(
      reconcileTimes(prev, {
        ...prev,
        choice: { kind: 'tutor', tutorId: 6, tutorName: 'Hadeer' },
      }).times,
    ).toBeUndefined();
    expect(
      reconcileTimes(prev, { ...prev, choice: { kind: 'match' } }).times,
    ).toBeUndefined();
    expect(
      reconcileTimes(prev, { ...prev, choice: undefined }).times,
    ).toBeUndefined();
    expect(
      reconcileTimes(prev, { ...prev, schedule: { ...prev.schedule } }).times,
    ).toBeUndefined();
    expect(
      reconcileTimes(prev, { ...prev, courseId: 11 }).times,
    ).toBeUndefined();
  });

  it('asks for one per lesson a week, one when not said', () => {
    expect(timesRequired({ days: [], windows: [], time_zone: 'UTC' })).toBe(1);
    expect(
      timesRequired({
        days: [],
        windows: [],
        time_zone: 'UTC',
        lessons_per_week: 2,
      }),
    ).toBe(2);
    const schedule = { days: [], windows: [], time_zone: 'UTC' };
    expect(timesRequired({ ...schedule, lessons_per_week: 5 })).toBe(5);
    expect(timesRequired({ ...schedule, lessons_per_week: 9 })).toBe(5);
  });
});

describe('draftFrom', () => {
  const params = (query: string) => new URLSearchParams(query);

  it('starts a parent on the child step and an adult on the course step', () => {
    expect(draftFrom(emptyDraft(), true, params('')).draft.step).toBe('who');
    expect(draftFrom(emptyDraft(), false, params('')).draft.step).toBe('what');
  });

  it('opens a trial link on the tutor step with that tutor preferred', () => {
    const { draft, preferredTutorId } = draftFrom(
      emptyDraft(),
      true,
      params('child=7&course=10&tutor=5&board=2'),
    );
    expect(draft).toMatchObject({
      childId: 7,
      courseId: 10,
      examBoardId: 2,
      step: 'tutors',
    });
    expect(preferredTutorId).toBe(5);
  });

  it('picks a course afresh when the link names another child than the saved draft', () => {
    const saved = {
      ...emptyDraft(),
      childId: 1,
      courseId: 10,
      step: 'hours' as const,
    };
    const { draft } = draftFrom(saved, true, params('child=2'));
    expect(draft).toMatchObject({
      childId: 2,
      courseId: undefined,
      step: 'what',
    });
  });

  it('carries the lessons a week a link names, up to 5', () => {
    const { draft } = draftFrom(
      emptyDraft(),
      true,
      params('child=7&course=10&tutor=5&lessons=2'),
    );
    expect(draft.schedule.lessons_per_week).toBe(2);
    expect(draft.step).toBe('tutors');
    for (const bad of ['0', '6', '1.5', 'x']) {
      expect(
        draftFrom(emptyDraft(), true, params(`course=10&lessons=${bad}`)).draft
          .schedule.lessons_per_week,
      ).toBeUndefined();
    }
  });

  it('drops times picked for another number of lessons a week', () => {
    const saved: BuyDraft = {
      ...emptyDraft(),
      childId: 7,
      schedule: { ...emptyDraft().schedule, lessons_per_week: 1 },
      times: [] as unknown as BuyDraft['times'],
    };
    const { draft } = draftFrom(saved, true, params('lessons=3'));
    expect(draft.schedule.lessons_per_week).toBe(3);
    expect(draft.times).toBeUndefined();
    expect(draftFrom(saved, true, params('lessons=1')).draft.times).toEqual([]);
  });

  it('a refresh stays on the step it was on, basket or not (17 Dec 2026)', () => {
    const saved = {
      ...emptyDraft(),
      childId: 1,
      basket: [line()],
      step: 'hours' as const,
    };
    expect(draftFrom(saved, true, params('')).draft.step).toBe('hours');
  });

  it('drops weekly times from an earlier visit when the link names the tutor', () => {
    const saved = {
      ...emptyDraft(),
      childId: 7,
      schedule: {
        days: ['tue' as const],
        windows: ['morning' as const],
        time_zone: 'Africa/Cairo',
      },
    };
    expect(
      draftFrom(saved, true, params('child=7&course=10&tutor=5')).draft.schedule
        .days,
    ).toEqual([]);
    expect(
      draftFrom(saved, true, params('child=7&course=10')).draft.schedule.days,
    ).toEqual(['tue']);
  });
});

describe('the saved draft', () => {
  const DAY = 24 * 60 * 60 * 1000;
  beforeEach(() => vi.stubGlobal('localStorage', memoryStorage()));
  afterEach(() => vi.unstubAllGlobals());

  const basket = (): BuyDraft => ({
    ...emptyDraft(),
    step: 'basket',
    basket: [line()],
  });

  it('comes back in a new tab, per payer, for a week', () => {
    saveDraft(7, basket(), 0);
    expect(loadDraft(7, 6 * DAY).basket).toHaveLength(1);
    expect(loadDraft(7, 6 * DAY).step).toBe('basket');
    expect(loadDraft(8, 0).basket).toHaveLength(0);
    expect(loadDraft(7, 8 * DAY)).toEqual(emptyDraft());
  });

  it('starts again from a draft saved without a date, or unreadable', () => {
    localStorage.setItem('tyro.buyDraft.7', JSON.stringify(basket()));
    expect(loadDraft(7, 0)).toEqual(emptyDraft());
    localStorage.setItem('tyro.buyDraft.7', 'not json');
    expect(loadDraft(7, 0)).toEqual(emptyDraft());
  });

  it('works without storage', () => {
    vi.stubGlobal('localStorage', blockedStorage());
    expect(() => saveDraft(7, basket())).not.toThrow();
    expect(loadDraft(7)).toEqual(emptyDraft());
    expect(() => clearDraft(7)).not.toThrow();
  });
});

describe('draftAfterCheckout', () => {
  const sent = (): BuyDraft => ({
    ...emptyDraft(),
    step: 'basket',
    basket: [line()],
    checkoutSlug: 'pay1',
  });

  it('empties the basket once the money was taken', () => {
    for (const status of ['paid', 'fulfilled', 'needs_review', 'refunded']) {
      expect(draftAfterCheckout(sent(), status)).toEqual(emptyDraft());
    }
  });

  it('keeps the basket for another try when the payment did not go through', () => {
    for (const status of ['failed', 'cancelled', 'expired']) {
      const next = draftAfterCheckout(sent(), status);
      expect(next.basket).toHaveLength(1);
      expect(next.step).toBe('basket');
      expect(next.checkoutSlug).toBeUndefined();
    }
  });

  it('leaves a draft alone while its payment is still open', () => {
    const draft = sent();
    expect(draftAfterCheckout(draft, 'pending')).toBe(draft);
    expect(draftAfterCheckout(draft, 'created')).toBe(draft);
  });
});

describe('openDraftAfterCheckout', () => {
  const sent = (overrides: Partial<BuyDraft> = {}): BuyDraft => ({
    ...emptyDraft(),
    step: 'basket',
    childId: 3,
    basket: [line()],
    checkoutSlug: 'pay1',
    pricing: { currency: 'AED', vatApplies: true, vatRatePercent: 5 },
    ...overrides,
  });

  it('sends a parent looking at a paid basket back to "who", not to a step with no child', () => {
    const next = openDraftAfterCheckout(sent(), 'fulfilled', true);
    expect(next.basket).toHaveLength(0);
    expect(next.step).toBe('who');
    expect(next.checkoutSlug).toBeUndefined();
    expect(next.pricing).toBeUndefined();
  });

  it('sends an adult learner back to the course step', () => {
    expect(openDraftAfterCheckout(sent(), 'paid', false).step).toBe('what');
  });

  it('keeps what a link just picked while emptying the paid basket', () => {
    const fromLink = sent({ step: 'tutors', childId: 3, courseId: 10 });
    const next = openDraftAfterCheckout(fromLink, 'fulfilled', true);
    expect(next).toMatchObject({ step: 'tutors', childId: 3, courseId: 10 });
    expect(next.basket).toHaveLength(0);
  });

  it('treats an unpaid checkout like draftAfterCheckout does', () => {
    const draft = sent();
    expect(openDraftAfterCheckout(draft, 'pending', true)).toBe(draft);
    expect(
      openDraftAfterCheckout(draft, 'cancelled', true).basket,
    ).toHaveLength(1);
  });
});

describe('settleCheckout', () => {
  beforeEach(() => vi.stubGlobal('localStorage', memoryStorage()));
  afterEach(() => vi.unstubAllGlobals());

  const sent = (slug: string): BuyDraft => ({
    ...emptyDraft(),
    step: 'basket',
    basket: [line()],
    checkoutSlug: slug,
  });

  it('clears the basket that was paid', () => {
    saveDraft(7, sent('pay1'));
    settleCheckout(7, 'pay1', 'fulfilled');
    expect(loadDraft(7)).toEqual(emptyDraft());
    expect(localStorage.getItem('tyro.buyDraft.7')).toBeNull();
  });

  it('keeps the basket when the payment was cancelled', () => {
    saveDraft(7, sent('pay1'));
    settleCheckout(7, 'pay1', 'cancelled');
    const draft = loadDraft(7);
    expect(draft.basket).toHaveLength(1);
    expect(draft.checkoutSlug).toBeUndefined();
  });

  it('leaves a basket alone when another payment settles (a renewal)', () => {
    saveDraft(7, sent('pay1'));
    settleCheckout(7, 'renewal9', 'fulfilled');
    expect(loadDraft(7).basket).toHaveLength(1);
    expect(loadDraft(7).checkoutSlug).toBe('pay1');
  });
});

describe("picking a basket line's times again", () => {
  const sun = {
    wday: 0,
    minute_of_day: 16 * 60,
    duration_minutes: 60,
    next_start: '2026-12-13T14:00:00Z',
  };
  const schedule: BasketLine['schedule'] = {
    days: ['sun'],
    windows: [],
    time_zone: 'Asia/Dubai',
    lessons_per_week: 1,
  };

  it('takes the line out and opens the times step with its picks', () => {
    const draft: BuyDraft = {
      ...emptyDraft(),
      step: 'basket',
      basket: [
        line({ key: 'a', studentId: 3, times: [sun], schedule }),
        line({ key: 'b', courseId: 11 }),
      ],
      times: [sun],
    };
    const next = reopenLineTimes(draft, 'a', true);
    expect(next.step).toBe('times');
    expect(next.basket.map((item) => item.key)).toEqual(['b']);
    expect(next).toMatchObject({
      childId: 3,
      courseId: 10,
      schedule,
      hours: 8,
      choice: { kind: 'tutor', tutorId: 5, tutorName: 'Mona' },
    });
    expect(next.times).toBeUndefined();
  });

  it('keeps an adult payer without a child, and leaves other lines alone', () => {
    const draft: BuyDraft = {
      ...emptyDraft(),
      step: 'basket',
      basket: [line({ key: 'a', times: [sun] })],
    };
    expect(reopenLineTimes(draft, 'a', false).childId).toBeUndefined();
    const match: BuyDraft = {
      ...draft,
      basket: [line({ key: 'm', choice: { kind: 'match' } })],
    };
    expect(reopenLineTimes(match, 'm', true)).toBe(match);
    expect(reopenLineTimes(draft, 'missing', true)).toBe(draft);
  });

  it('knows the refusal for a picked time taken since', () => {
    const refusal = (data: unknown) => ({ response: { status: 422, data } });
    expect(
      pickedTimesRefused(
        refusal({
          errors: [
            "Sun 4:00 PM (Cairo time) is no longer open on the tutor's calendar; please pick another time",
          ],
        }),
      ),
    ).toBe(true);
    expect(pickedTimesRefused(refusal({ code: 'times_not_open' }))).toBe(true);
    expect(
      pickedTimesRefused(
        refusal({ errors: ['Choose one of the package sizes'] }),
      ),
    ).toBe(false);
    expect(pickedTimesRefused(new Error('network'))).toBe(false);
  });
});

describe('withLine', () => {
  it('replaces the line being changed, in its place, even for another course', () => {
    const basket = [
      line({ key: 'a' }),
      line({ key: 'b', courseId: 11 }),
      line({ key: 'c', courseId: 12 }),
    ];
    const changed = line({ key: 'new', courseId: 20 });

    expect(withLine(basket, changed, 'b').map((l) => l.key)).toEqual([
      'a',
      'new',
      'c',
    ]);
  });

  it('adds a new line when nothing is being changed', () => {
    const basket = [line({ key: 'a' })];

    expect(
      withLine(basket, line({ key: 'b', courseId: 11 })).map((l) => l.key),
    ).toEqual(['a', 'b']);
  });

  it('never keeps two lines for the same child and course', () => {
    const basket = [
      line({ key: 'a', hours: 8 }),
      line({ key: 'b', courseId: 11 }),
    ];
    const again = line({ key: 'c', hours: 16 });

    expect(withLine(basket, again).map((l) => [l.key, l.hours])).toEqual([
      ['c', 16],
      ['b', 8],
    ]);
  });

  it('a different child with the same course is its own line', () => {
    const basket = [line({ key: 'a' })];

    expect(
      withLine(basket, line({ key: 'b', studentId: 2 })).map((l) => l.key),
    ).toEqual(['a', 'b']);
  });
});

describe('withHours', () => {
  const sizes = [
    { hours: 8, price: 880, vat: 0, floorPrice: 500 },
    { hours: 16, price: 1675, vat: 0, floorPrice: 1000 },
  ];

  it('moves the line to another of its sizes, with that size price', () => {
    const changed = withHours(line({ sizes }), 16);

    expect([changed.hours, changed.price, changed.floorPrice]).toEqual([
      16, 1675, 1000,
    ]);
  });

  it('leaves the line as it is for a size it does not have', () => {
    const before = line({ sizes });

    expect(withHours(before, 24)).toBe(before);
    expect(withHours(line({}), 16).hours).toBe(8);
  });
});

describe('offerSavingCents', () => {
  it('adds what the offers take off the usual prices', () => {
    const lines = [
      line({ key: 'a', price: 880, listPrice: 950 }),
      line({ key: 'b', price: 1675, listPrice: 1900 }),
      line({ key: 'c', price: 690 }),
    ];

    expect(offerSavingCents(lines)).toBe(29500);
  });

  it('moves with the hours picked in the basket', () => {
    const sizes = [
      { hours: 8, price: 880, listPrice: 950, vat: 0, floorPrice: 500 },
      { hours: 24, price: 2350, listPrice: 2500, vat: 0, floorPrice: 1500 },
    ];

    expect(offerSavingCents([withHours(line({ sizes }), 24)])).toBe(15000);
  });
});

describe('one field per child in the basket', () => {
  const course = (
    id: number,
    extra: Partial<{ sub: number; board: number; curriculum: number }> = {},
  ) => ({
    id,
    curriculum: { id: extra.curriculum ?? 1 },
    subject: { id: 7 },
    sub_curriculum: extra.sub ? { id: extra.sub } : null,
    exam_board: extra.board ? { id: extra.board } : null,
  });
  const courses = [
    course(10),
    course(11),
    course(12, { sub: 3 }),
    course(13, { curriculum: 2 }),
  ];
  const basket = [line({ key: 'a', courseId: 10, examBoardId: 50 })];
  const find = (
    studentId: number,
    index: number,
    boardId: number,
    editingKey?: string,
  ) =>
    sameFieldLine(basket, courses, {
      studentId,
      course: courses[index],
      boardId,
      editingKey,
    });

  it('refuses another grade or tutor on the same field for the same child', () => {
    expect(find(1, 1, 50)?.key).toBe('a');
  });

  it('allows another level, board, curriculum or child, and the line being changed', () => {
    expect(find(1, 2, 50)).toBeUndefined();
    expect(find(1, 1, 51)).toBeUndefined();
    expect(find(1, 3, 50)).toBeUndefined();
    expect(find(2, 1, 50)).toBeUndefined();
    expect(find(1, 1, 50, 'a')).toBeUndefined();
  });

  it('names packages by curriculum, level and subject, not grade', () => {
    expect(fieldNameKey('IGCSE OL - G11 - English (Edexcel)')).toBe(
      fieldNameKey('IGCSE OL - G12 - English'),
    );
    expect(
      runningPackageFor(
        [
          { course_name: 'IGCSE OL - G10 - English', running: false },
          { course_name: 'IGCSE OL - G11 - English', running: true },
        ],
        'IGCSE OL - G12 - English (Edexcel)',
      )?.course_name,
    ).toBe('IGCSE OL - G11 - English');
    expect(
      runningPackageFor(
        [{ course_name: 'IGCSE OL - G10 - English', running: false }],
        'IGCSE OL - G12 - English',
      ),
    ).toBeUndefined();
    expect(fieldNameKey('IGCSE OL - G12 - English')).not.toBe(
      fieldNameKey('IGCSE AS - G12 - English'),
    );
  });

  it('treats another exam board as another course; an unknown board still matches', () => {
    const cambridge = {
      course_name: 'IGCSE - Year 10 - Mathematics',
      running: true,
      exam_board_id: 1,
    };
    expect(
      runningPackageFor([cambridge], 'IGCSE - Year 10 - Mathematics', 2),
    ).toBeUndefined();
    expect(
      runningPackageFor([cambridge], 'IGCSE - Year 10 - Mathematics', 1),
    ).toBe(cambridge);
    expect(
      runningPackageFor([cambridge], 'IGCSE - Year 10 - Mathematics'),
    ).toBe(cambridge);
    expect(
      runningPackageFor(
        [{ ...cambridge, exam_board_id: null }],
        'IGCSE - Year 10 - Mathematics',
        2,
      ),
    ).toBeDefined();
  });

  it('skips a package whose tutor is full after a hold: another tutor is open', () => {
    const full = {
      course_name: 'IGCSE OL - G11 - English',
      running: true,
      tutor_full_after_hold: true,
    };
    expect(
      runningPackageFor([full], 'IGCSE OL - G12 - English'),
    ).toBeUndefined();
    expect(
      runningPackageFor(
        [
          full,
          {
            course_name: 'IGCSE OL - G10 - English',
            running: true,
            tutor_full_after_hold: false,
          },
        ],
        'IGCSE OL - G12 - English',
      )?.course_name,
    ).toBe('IGCSE OL - G10 - English');
  });
});

describe('times already taken', () => {
  const at = (wday: number, minute: number, length = 60) => ({
    wday,
    minute_of_day: minute,
    duration_minutes: length,
    next_start: '2027-01-05T15:00:00Z',
  });

  it('overlap is any shared minute of the week, across midnight too', () => {
    expect(weeklyOverlap(at(2, 1020), at(2, 1050))).toBe(true);
    expect(weeklyOverlap(at(2, 1020), at(2, 1080))).toBe(false);
    expect(weeklyOverlap(at(6, 1410), at(0, 0))).toBe(true);
  });

  it('a lesson the child has, or a basket time for the child or the tutor, takes the time', () => {
    expect(
      takenReason(
        { ...at(2, 1020), student_busy: 'Biology with Reem' },
        { studentId: 1, basket: [] },
      ),
    ).toEqual({ kind: 'lesson', what: 'Biology with Reem' });
    const basket = [line({ key: 'a', times: [at(2, 1020)] })];
    expect(takenReason(at(2, 1050), { studentId: 1, basket })).toEqual({
      kind: 'basket',
      course: 'IGCSE - Year 10 - Mathematics',
      child: 'Omar',
    });
    expect(
      takenReason(at(2, 1050), { studentId: 2, tutorId: 5, basket })?.kind,
    ).toBe('basket');
    expect(
      takenReason(at(2, 1050), { studentId: 2, tutorId: 6, basket }),
    ).toBeNull();
    expect(
      takenReason(at(2, 1050), { studentId: 1, basket, editingKey: 'a' }),
    ).toBeNull();
  });
});
