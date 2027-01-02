/**
 * What the bell keeps in this browser: small things the server needn't know.
 * A private window can refuse to keep anything; the bell then works without.
 */
import store from '../../redux/store';

const PREFIX = 'nafham.bell.';

/** Two people sharing a computer each keep their own */
export const mine = (name: string) =>
  `${name}.${store.getState().user.currentUser?.id ?? 'me'}`;

export const readNumber = (name: string): number => {
  try {
    return Number(localStorage.getItem(PREFIX + name)) || 0;
  } catch {
    return 0;
  }
};

export const writeValue = (name: string, value: number) => {
  try {
    localStorage.setItem(PREFIX + name, String(value));
  } catch {
    // Not kept: see above
  }
};

const CLAIM = `${PREFIX}claim.`;
// Longer than the slowest tab takes to ask (checking.ts): it must still find the claim
const CLAIM_MS = 10 * 60_000;

const forgetOldClaims = (now: number) =>
  Object.keys(localStorage)
    .filter((name) => name.startsWith(CLAIM))
    .filter((name) => now - Number(localStorage.getItem(name)) >= CLAIM_MS)
    .forEach((name) => localStorage.removeItem(name));

/** True in this person's first tab that asks for this; false in their others that see the same notice */
export const claimOnce = (what: string, now = Date.now()): boolean => {
  const name = CLAIM + mine(what);
  try {
    forgetOldClaims(now);
    if (localStorage.getItem(name)) return false;
    localStorage.setItem(name, String(now));
  } catch {
    // Better twice than never
  }
  return true;
};
