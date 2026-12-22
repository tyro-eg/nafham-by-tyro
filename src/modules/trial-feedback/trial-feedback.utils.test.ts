import { describe, expect, it } from 'vitest';
import {
  bookPlanPath,
  editableUntil,
  emptyFeedbackDraft,
  feedbackWindowClosed,
  firstName,
  inputFromDraft,
  trialDidNotTakePlace,
  validateDraft,
} from './trial-feedback.utils';

describe('trial feedback', () => {
  it('links the buy wizard to the child, course and tutor', () => {
    expect(
      bookPlanPath({ student_id: 7, grade_subject_id: 12, tutor_id: 3 }),
    ).toBe('/buy?child=7&course=12&tutor=3');
    expect(
      bookPlanPath({
        student_id: 7,
        grade_subject_id: 12,
        tutor_id: 3,
        exam_board_id: 4,
      }),
    ).toBe('/buy?child=7&course=12&tutor=3&board=4');
    expect(
      bookPlanPath({
        student_id: 7,
        grade_subject_id: 12,
        tutor_id: 3,
        buy_path: '/buy?board=4&child=7',
      }),
    ).toBe('/buy?board=4&child=7');
  });

  it('carries the recommended lessons a week to the buy wizard', () => {
    expect(
      bookPlanPath({
        student_id: 7,
        grade_subject_id: 12,
        tutor_id: 3,
        lessons_per_week: 2,
      }),
    ).toBe('/buy?child=7&course=12&tutor=3&lessons=2');
    // The backend's link already has it: used as it is
    expect(
      bookPlanPath({
        student_id: 7,
        grade_subject_id: 12,
        tutor_id: 3,
        lessons_per_week: 2,
        buy_path: '/buy?child=7&course=12&tutor=3&lessons=2',
      }),
    ).toBe('/buy?child=7&course=12&tutor=3&lessons=2');
  });

  it('recommends 1 to 3 lessons a week, what the buy page offers', () => {
    const draft = {
      summary: 'Went well',
      level: 'on_track' as const,
      focus: 'Fractions',
      note_to_family: '',
    };
    expect(validateDraft({ ...draft, lessons_per_week: 3 })).toEqual({});
    expect(validateDraft({ ...draft, lessons_per_week: 4 })).toEqual({
      lessons_per_week: 'PICK_LESSONS',
    });
  });

  it('knows a cancelled or missed trial did not take place', () => {
    expect(trialDidNotTakePlace('cancelled')).toBe(true);
    expect(trialDidNotTakePlace('canceled')).toBe(true);
    expect(trialDidNotTakePlace('missed')).toBe(true);
    expect(trialDidNotTakePlace('completed')).toBe(false);
    expect(trialDidNotTakePlace('scheduled')).toBe(false);
    expect(trialDidNotTakePlace(undefined)).toBe(false);
  });

  it('asks for everything but the note', () => {
    expect(validateDraft(emptyFeedbackDraft())).toEqual({
      summary: 'REQUIRED',
      level: 'PICK_LEVEL',
      focus: 'REQUIRED',
      lessons_per_week: 'PICK_LESSONS',
    });
  });

  it('holds the backend limits', () => {
    const errors = validateDraft({
      summary: 'a'.repeat(2001),
      level: 'on_track',
      focus: 'Fractions',
      lessons_per_week: 2,
      note_to_family: 'b'.repeat(1001),
    });
    expect(errors).toEqual({ summary: 'TOO_LONG', note_to_family: 'TOO_LONG' });
  });

  it('sends a blank note as null and trims the rest', () => {
    expect(
      inputFromDraft({
        summary: ' Went well ',
        level: 'ahead',
        focus: ' Algebra ',
        lessons_per_week: 3,
        note_to_family: '   ',
      }),
    ).toEqual({
      summary: 'Went well',
      level: 'ahead',
      focus: 'Algebra',
      lessons_per_week: 3,
      note_to_family: null,
    });
  });

  it('can be changed for 2 days after writing', () => {
    expect(
      editableUntil({ created_at: '2026-12-10T10:00:00Z' }).toISOString(),
    ).toBe('2026-12-12T10:00:00.000Z');
  });

  it('takes the first name', () => {
    expect(firstName('Sara Ahmed')).toBe('Sara');
    expect(firstName('')).toBe('');
  });
});

describe('feedbackWindowClosed', () => {
  const now = new Date('2026-12-20T12:00:00Z').getTime();

  it('is closed once the trial ended more than 14 days ago', () => {
    expect(feedbackWindowClosed('2026-12-06T11:00:00Z', now)).toBe(true);
  });

  it('is open within 14 days, and unknown without a time', () => {
    expect(feedbackWindowClosed('2026-12-06T13:00:00Z', now)).toBe(false);
    expect(feedbackWindowClosed('2026-12-19T12:00:00Z', now)).toBe(false);
    expect(feedbackWindowClosed(undefined, now)).toBe(false);
  });
});
