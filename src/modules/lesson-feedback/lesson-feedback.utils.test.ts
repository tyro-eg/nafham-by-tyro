import { describe, expect, it } from 'vitest';
import {
  emptyRating,
  formFromRound,
  inputFromForm,
  ratingError,
  reviewFromForm,
  roundPath,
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

  it('needs progress and the three texts, within the limits', () => {
    const form = formFromRound({ report: null, draft: null });
    expect(validateReport(form)).toEqual({
      progress: 'PICK_PROGRESS',
      covered: 'REQUIRED',
      strengths: 'REQUIRED',
      focus: 'REQUIRED',
    });
    const full = {
      progress: 'steady' as const,
      covered: ' a ',
      strengths: 'b',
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

  it('rates with stars, known tags and an optional comment', () => {
    const form = emptyRating();
    expect(ratingError(form)).toBe('PICK_STARS');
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
    expect(suggestsCall(2)).toBe(true);
    expect(suggestsCall(3)).toBe(false);
    expect(suggestsCall(0)).toBe(false);
  });
});
