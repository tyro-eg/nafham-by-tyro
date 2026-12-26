/**
 * Why the server refused (Accounts::Activation's `code`). Each has a
 * sentence of ours in both languages (ACTIVATE.ERRORS.<CODE>): the server's
 * own words are English only.
 */
export const ACTIVATION_CODES = ['active', 'invalid'] as const;
export type ActivationCode = (typeof ACTIVATION_CODES)[number];

/** What the page says: a sentence of ours (its key), or the server's words */
export type ActivationProblem = { key: string } | { text: string };

export interface ActivationFailure {
  /** The server's reason, when it is one the page knows */
  code: ActivationCode | null;
  problem: ActivationProblem;
  /** Nothing is wrong with the link or what was typed: asking again may work */
  retry: boolean;
}

/**
 * What went wrong with a request of the activation page. `during`: the
 * first load of the link, or something the person pressed.
 */
export const activationFailure = (
  err: unknown,
  during: 'load' | 'action',
): ActivationFailure => {
  const general = {
    key: during === 'load' ? 'ACTIVATE.LOAD_FAILED' : 'ACTIVATE.TRY_AGAIN',
  };
  const response = (
    err as {
      response?: {
        status?: number;
        data?: { errors?: unknown; code?: unknown } | null;
      };
    } | null
  )?.response;
  // No answer at all (offline, timed out): the link itself may be fine
  if (!response) {
    return {
      code: null,
      problem: {
        key:
          during === 'load'
            ? 'ACTIVATE.LOAD_FAILED'
            : 'ACTIVATE.ERRORS.NETWORK',
      },
      retry: true,
    };
  }

  const code = ACTIVATION_CODES.find((known) => known === response.data?.code);
  if (code) {
    return {
      code,
      problem: { key: `ACTIVATE.ERRORS.${code.toUpperCase()}` },
      retry: false,
    };
  }
  // The link is wrong or too old
  if (response.status === 404) {
    return { code: null, problem: { key: 'ACTIVATE.BAD_LINK' }, retry: false };
  }

  const errors = response.data?.errors;
  const first = Array.isArray(errors) ? errors[0] : null;
  const retry = (response.status ?? 0) >= 500;
  // A reason this page does not know yet: the server's words beat none
  if (typeof first === 'string' && first.trim()) {
    return { code: null, problem: { text: first.trim() }, retry };
  }
  return { code: null, problem: general, retry };
};
