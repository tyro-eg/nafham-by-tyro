import { describe, expect, it } from 'vitest';

import en from '../../component/i18next/locales/en/translation.json';
import ar from '../../component/i18next/locales/ar/translation.json';
import type { FeedbackRound } from '../../hooks/useLessonFeedback';
import { pathLabelOf } from '../messages/message-model';
import {
  PROGRESS,
  TAGS,
  emptyRating,
  formFromRound,
  homeRounds,
  inputFromForm,
  isolate,
  paysForLessons,
  ratingCard,
  ratingError,
  reportMissed,
  reviewFromForm,
  roundPath,
  savedKind,
  sendOnce,
  startsFromDraft,
  suggestsCall,
  toggleTag,
  validateReport,
  wantsRating,
} from './lesson-feedback.utils';

const report = {
  id: 1,
  feedback_round_id: 9,
  progress: 'steady' as const,
  covered: 'Sent cover',
  strengths: 'Sent strengths',
  focus: 'Sent focus',
  note_to_family: null,
  created_at: '2026-12-14T10:00:00Z',
  updated_at: '2026-12-14T10:00:00Z',
  editable: true,
};

const round = (overrides: Partial<FeedbackRound> = {}): FeedbackRound => ({
  id: 12,
  number: 1,
  student_id: 5,
  student_name: 'Omar',
  tutor_id: 3,
  tutor_name: 'Sara Adel',
  grade_subject_id: 9,
  course_name: 'IGCSE Chemistry',
  opened_at: '2026-12-14T10:00:00Z',
  lessons_count: 4,
  last_lesson_at: '2026-12-14T08:50:00Z',
  report: null,
  report_status: 'due',
  draft: null,
  can_write: false,
  can_rate: false,
  review_closes_at: null,
  review: null,
  facts: null,
  ...overrides,
});

const filled = {
  progress: 'steady' as const,
  covered: 'a',
  strengths: 'b',
  focus: 'c',
  note_to_family: '',
};

describe('lesson feedback', () => {
  it('links to the round, and to its rating card', () => {
    expect(roundPath(9)).toBe('/progress-reports/9');
    expect(roundPath(9, true)).toBe('/progress-reports/9?rate=1');
    expect(wantsRating('?rate=1')).toBe(true);
    expect(wantsRating('?x=1')).toBe(false);
  });

  it('starts from the sent report, else the draft, else empty', () => {
    const draft = { covered: 'AI cover', progress: 'improving' };
    expect(formFromRound({ report, draft }).covered).toBe('Sent cover');
    expect(formFromRound({ report: null, draft })).toEqual({
      progress: 'improving',
      covered: 'AI cover',
      strengths: '',
      focus: '',
      note_to_family: '',
    });
    expect(
      formFromRound({ report: null, draft: { progress: 'great' } }).progress,
    ).toBe('');
    expect(startsFromDraft({ report: null, draft })).toBe(true);
    expect(startsFromDraft({ report, draft })).toBe(false);
    expect(startsFromDraft({ report: null, draft: {} })).toBe(false);
  });

  it('takes a draft with odd values as empty, and does not claim it', () => {
    // Stored as the AI gave it: nulls, lists, a language and nothing else
    const odd = {
      covered: null,
      strengths: ['one', 'two'],
      focus: 3,
      note_to_family: null,
      language: 'ar',
    } as unknown as FeedbackRound['draft'];
    expect(formFromRound({ report: null, draft: odd })).toEqual({
      progress: '',
      covered: '',
      strengths: '',
      focus: '',
      note_to_family: '',
    });
    expect(startsFromDraft({ report: null, draft: odd })).toBe(false);
    expect(
      startsFromDraft({ report: null, draft: { language: 'en', focus: '  ' } }),
    ).toBe(false);
    expect(
      validateReport(formFromRound({ report: null, draft: odd })),
    ).toMatchObject({ covered: 'REQUIRED' });
  });

  it('needs progress and the three texts, within the limits', () => {
    const form = formFromRound({ report: null, draft: null });
    expect(validateReport(form)).toEqual({
      progress: 'PICK_PROGRESS',
      covered: 'REQUIRED',
      strengths: 'REQUIRED',
      focus: 'REQUIRED',
    });
    const full = {
      ...filled,
      covered: ' a ',
      focus: 'c'.repeat(2001),
      note_to_family: '  ',
    };
    expect(validateReport(full)).toEqual({ focus: 'TOO_LONG' });
    expect(inputFromForm({ ...full, focus: 'c' })).toEqual({
      progress: 'steady',
      covered: 'a',
      strengths: 'b',
      focus: 'c',
      note_to_family: null,
    });
  });

  it('refuses whitespace and measures the text as it is sent', () => {
    expect(
      validateReport({ ...filled, covered: ' \n\t ', strengths: '\u00a0' }),
    ).toEqual({ covered: 'REQUIRED', strengths: 'REQUIRED' });
    // The AI's 2000 characters with a line break after them still go
    expect(
      validateReport({ ...filled, focus: `${'c'.repeat(2000)}\n` }),
    ).toEqual({});
    expect(
      validateReport({ ...filled, note_to_family: `${'n'.repeat(1000)} ` }),
    ).toEqual({});
    expect(
      validateReport({ ...filled, note_to_family: 'n'.repeat(1001) }),
    ).toEqual({ note_to_family: 'TOO_LONG' });
  });

  it('counts Arabic text, with its marks, as the server does', () => {
    // Letters and harakat are one UTF-16 unit and one Ruby character each
    const word = 'تَقَدُّم ';
    expect(word.length).toBe([...word].length);
    const atLimit = word.repeat(300).slice(0, 1999) + 'م';
    expect(atLimit.length).toBe(2000);
    expect(validateReport({ ...filled, covered: atLimit })).toEqual({});
    expect(validateReport({ ...filled, covered: `${atLimit}م` })).toEqual({
      covered: 'TOO_LONG',
    });
  });

  it('tells a first send from a correction', () => {
    const corrected = { ...report, updated_at: '2026-12-15T09:00:00Z' };
    expect(savedKind(null, report)).toBe('sent');
    expect(savedKind(report, report)).toBe('changed');
    expect(savedKind(report, corrected)).toBe('changed');
    // Sent from another tab first: this one corrected it, nobody emailed
    expect(savedKind(null, corrected)).toBe('changed');
  });

  it('sends one request at a time', async () => {
    const busy = { current: false };
    let finish = () => {};
    let calls = 0;
    const request = () =>
      new Promise<void>((resolve) => {
        calls += 1;
        finish = resolve;
      });
    const first = sendOnce(busy, request);
    const second = sendOnce(busy, request); // the double click
    expect(calls).toBe(1);
    finish();
    await Promise.all([first, second]);
    expect(busy.current).toBe(false);

    // A failure frees it too
    await expect(
      sendOnce(busy, () => Promise.reject(new Error('422'))),
    ).rejects.toThrow('422');
    expect(busy.current).toBe(false);
    const third = sendOnce(busy, request);
    expect(calls).toBe(2);
    finish();
    await third;
  });

  it('rates with stars, known tags and an optional comment', () => {
    const form = emptyRating();
    expect(ratingError(form)).toBe('PICK_STARS');
    expect(ratingError({ ...form, rating: 6 })).toBe('PICK_STARS');
    const tags = toggleTag(toggleTag([], 'on_time'), 'engaging');
    expect(toggleTag(tags, 'on_time')).toEqual(['engaging']);
    expect(
      reviewFromForm({
        rating: 4,
        tags: [...tags, 'rude'],
        comment: ' ',
        wants_call: false,
      }),
    ).toEqual({
      rating: 4,
      tags: ['on_time', 'engaging'],
      comment: null,
      wants_call: false,
    });
    expect(ratingError({ ...form, rating: 3, comment: 'x'.repeat(2001) })).toBe(
      'TOO_LONG',
    );
    expect(
      ratingError({ ...form, rating: 3, comment: `${'x'.repeat(2000)}  ` }),
    ).toBeNull();
    expect(suggestsCall(2)).toBe(true);
    expect(suggestsCall(3)).toBe(false);
    expect(suggestsCall(0)).toBe(false);
  });

  it('lets only whoever pays rate', () => {
    expect(paysForLessons({ type: 'Parent', family_id: 4 })).toBe(true);
    expect(paysForLessons({ type: 'Student' })).toBe(true);
    // A student with their own login inside a family reads only
    expect(paysForLessons({ type: 'Student', family_id: 4 })).toBe(false);
    expect(paysForLessons({ type: 'Tutor' })).toBe(false);
    expect(paysForLessons(null)).toBe(false);
  });

  it('shows the rating form, the rating given, or that it closed', () => {
    const review = {
      rating: 4,
      tags: [],
      comment: null,
      wants_call: false,
      created_at: '2026-12-15T10:00:00Z',
    };
    const closes = '2026-12-21T10:00:00Z';
    expect(ratingCard(round({ can_rate: true }), false)).toBe('form');
    expect(ratingCard(round({ review }), false)).toBe('rated');
    // Rated in another tab while this one had the form open
    expect(ratingCard(round({ review, can_rate: false }), true)).toBe('rated');
    expect(ratingCard(round({ review_closes_at: closes }), true)).toBe(
      'closed',
    );
    // Closed and they didn't come to rate: nothing to say
    expect(ratingCard(round({ review_closes_at: closes }), false)).toBeNull();
    // Never asked (no closing time): not "closed"
    expect(ratingCard(round(), true)).toBeNull();
  });

  it('puts rounds to rate first on the home page, and drops dead ones', () => {
    const rounds = [
      round({ id: 1, report, report_status: 'written' }),
      round({ id: 2, report_status: 'closed' }), // nothing to read or do
      round({ id: 3, can_rate: true, report_status: 'closed' }),
      round({ id: 4, report_status: 'due' }),
      round({ id: 5, can_rate: true, report, report_status: 'written' }),
    ];
    expect(homeRounds(rounds).map((r) => r.id)).toEqual([3, 5, 1]);
    expect(homeRounds([])).toEqual([]);
    expect(reportMissed(round({ report_status: 'closed' }))).toBe(true);
    expect(reportMissed(round({ report_status: 'late' }))).toBe(false);
  });

  it('keeps names apart from the sentence around them', () => {
    expect(isolate('Sara')).toBe('\u2068Sara\u2069');
  });

  it('labels the chat notices that link here', () => {
    expect(pathLabelOf(roundPath(12), 'progress_report')).toBe(
      'LESSON_FEEDBACK.CHAT.READ',
    );
    expect(pathLabelOf(roundPath(12, true), 'lesson_review_request')).toBe(
      'LESSON_FEEDBACK.CHAT.RATE',
    );
  });
});

// ---------- Translations ----------

type Tree = { [key: string]: string | Tree };
const PLURAL = /_(zero|one|two|few|many|other)$/;

/** Every leaf key under a node, plural forms folded into their base */
const keysOf = (node: Tree, path = ''): Map<string, Set<string>> => {
  const found = new Map<string, Set<string>>();
  for (const [key, value] of Object.entries(node)) {
    const full = path ? `${path}.${key}` : key;
    if (typeof value === 'object') {
      keysOf(value, full).forEach((forms, base) => found.set(base, forms));
      continue;
    }
    const form = full.match(PLURAL)?.[1] ?? '';
    const base = full.replace(PLURAL, '');
    found.set(base, (found.get(base) ?? new Set()).add(form));
  }
  return found;
};

const enKeys = keysOf((en as unknown as Tree).LESSON_FEEDBACK as Tree);
const arKeys = keysOf((ar as unknown as Tree).LESSON_FEEDBACK as Tree);

const sources = import.meta.glob(
  [
    './*.tsx',
    '../dashboard/tutor-dashboard.component.tsx',
    '../messages/message-model.ts',
  ],
  { query: '?raw', import: 'default', eager: true },
) as Record<string, string>;

/** The keys the code asks for: written out, and built from the lists */
const usedKeys = () => {
  const used = new Set<string>();
  Object.values(sources).forEach((source) => {
    for (const [, key] of source.matchAll(/'LESSON_FEEDBACK\.([A-Z_.]+)'/g))
      used.add(key);
  });
  PROGRESS.forEach((p) => used.add(`PROGRESS.${p.toUpperCase()}`));
  TAGS.forEach((tag) => used.add(`TAGS.${tag.toUpperCase()}`));
  ['COVERED', 'STRENGTHS', 'FOCUS', 'NOTE_TO_FAMILY'].forEach((field) => {
    used.add(`FORM.${field}`);
    used.add(`FORM.${field}_HINT`);
  });
  ['REQUIRED', 'TOO_LONG', 'PICK_PROGRESS'].forEach((error) =>
    used.add(`FORM.ERRORS.${error}`),
  );
  return used;
};

describe('lesson feedback translations', () => {
  it('has every key the screens use, in English and Arabic', () => {
    const used = [...usedKeys()];
    expect(used.length).toBeGreaterThan(50);
    expect(used.filter((key) => !enKeys.has(key))).toEqual([]);
    expect(used.filter((key) => !arKeys.has(key))).toEqual([]);
  });

  it('has no key the screens never use', () => {
    const used = usedKeys();
    expect([...enKeys.keys()].filter((key) => !used.has(key))).toEqual([]);
  });

  it('has the same keys in both, each counted text in all its forms', () => {
    expect([...arKeys.keys()].sort()).toEqual([...enKeys.keys()].sort());
    enKeys.forEach((forms, key) => {
      if (forms.has('')) return;
      expect([...forms].sort(), `en ${key}`).toEqual(['one', 'other']);
      expect(arKeys.get(key)?.size, `ar ${key}`).toBe(6);
    });
  });
});
