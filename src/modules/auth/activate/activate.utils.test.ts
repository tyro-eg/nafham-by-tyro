import { describe, expect, it } from 'vitest';
import en from '../../../component/i18next/locales/en/translation.json';
import ar from '../../../component/i18next/locales/ar/translation.json';
import { ACTIVATION_CODES, activationFailure } from './activate.utils';

/** An axios-style failure with the server's answer */
const refused = (status: number, data: unknown) => ({
  response: { status, data },
});

describe('what the page says when the server refuses', () => {
  it('has a sentence in both languages for every reason the server gives', () => {
    for (const code of ACTIVATION_CODES) {
      const { problem } = activationFailure(
        refused(422, { errors: ['English only'], code }),
        'action',
      );
      expect(problem).toEqual({ key: `ACTIVATE.ERRORS.${code.toUpperCase()}` });
      const name = code.toUpperCase() as keyof typeof en.ACTIVATE.ERRORS;
      expect(en.ACTIVATE.ERRORS[name]).toBeTruthy();
      expect(ar.ACTIVATE.ERRORS[name]).toBeTruthy();
      expect(ar.ACTIVATE.ERRORS[name]).not.toBe(en.ACTIVATE.ERRORS[name]);
    }
  });

  it('uses our sentence, not the server’s English, for a known reason', () => {
    const failure = activationFailure(
      refused(422, {
        errors: ['The two passwords are not the same'],
        code: 'invalid',
      }),
      'action',
    );
    expect(failure).toEqual({
      code: 'invalid',
      problem: { key: 'ACTIVATE.ERRORS.INVALID' },
      retry: false,
    });
  });

  it('names the reason, so the page can act on it', () => {
    expect(
      activationFailure(refused(409, { errors: ['x'], code: 'active' }), 'load')
        .code,
    ).toBe('active');
  });

  it('falls back to the server’s words only for a reason it does not know', () => {
    expect(
      activationFailure(
        refused(422, { errors: ['Phone is being changed'], code: 'frozen' }),
        'action',
      ),
    ).toEqual({
      code: null,
      problem: { text: 'Phone is being changed' },
      retry: false,
    });
    expect(
      activationFailure(
        refused(422, { errors: ['No password given'] }),
        'action',
      ).problem,
    ).toEqual({ text: 'No password given' });
  });

  it('says "bad link" only when the server says the link is wrong', () => {
    expect(
      activationFailure(
        refused(404, {
          errors: ['This activation link is not valid or has expired.'],
        }),
        'load',
      ),
    ).toEqual({
      code: null,
      problem: { key: 'ACTIVATE.BAD_LINK' },
      retry: false,
    });
  });

  it('says "could not load, try again" when the first load gets no answer', () => {
    for (const err of [new Error('Network Error'), { code: 'ECONNABORTED' }]) {
      expect(activationFailure(err, 'load')).toEqual({
        code: null,
        problem: { key: 'ACTIVATE.LOAD_FAILED' },
        retry: true,
      });
    }
    expect(en.ACTIVATE.LOAD_FAILED).toBeTruthy();
    expect(ar.ACTIVATE.LOAD_FAILED).toBeTruthy();
  });

  it('offers the first load again when the server itself failed', () => {
    expect(activationFailure(refused(503, '<html>'), 'load')).toEqual({
      code: null,
      problem: { key: 'ACTIVATE.LOAD_FAILED' },
      retry: true,
    });
  });

  it('blames the connection when a pressed button gets no answer', () => {
    expect(activationFailure(new Error('Network Error'), 'action')).toEqual({
      code: null,
      problem: { key: 'ACTIVATE.ERRORS.NETWORK' },
      retry: true,
    });
  });

  it('has a general sentence when the server gives no reason', () => {
    expect(activationFailure(refused(422, null), 'action').problem).toEqual({
      key: 'ACTIVATE.TRY_AGAIN',
    });
    expect(
      activationFailure(refused(422, { errors: [] }), 'action').problem,
    ).toEqual({ key: 'ACTIVATE.TRY_AGAIN' });
  });
});
