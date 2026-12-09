import { describe, expect, it } from 'vitest';
import { trialRequestBody } from './useTrial';

const base = {
  grade_subject_id: 4,
  start_time: '2026-12-12T15:00:00Z',
  time_zone: 'Africa/Cairo',
  dispatch: 'direct' as const,
  tutor_id: 9,
};

describe('trialRequestBody', () => {
  it('stays JSON when no files were added', () => {
    expect(trialRequestBody({ ...base, files: [] })).toEqual({
      trial_request: base,
    });
  });

  it('is multipart with Rails keys when files were added', () => {
    const file = new File(['%PDF-1.4'], 'worksheet.pdf', {
      type: 'application/pdf',
    });
    const body = trialRequestBody({ ...base, note: undefined, files: [file] });

    expect(body).toBeInstanceOf(FormData);
    const form = body as FormData;
    expect(form.get('trial_request[grade_subject_id]')).toBe('4');
    expect(form.get('trial_request[tutor_id]')).toBe('9');
    expect(form.has('trial_request[note]')).toBe(false);
    const sent = form.getAll('trial_request[files][]') as File[];
    expect(sent.map((f) => f.name)).toEqual(['worksheet.pdf']);
  });
});
