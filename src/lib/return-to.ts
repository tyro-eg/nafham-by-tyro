/**
 * Where a signed-out visitor was going when a page asked them to sign in
 * (a buy link from an email, a receipt), so login and register can take
 * them there instead of to their home page. Kept for a short while only: an
 * old destination must not hijack a later, unrelated sign-in.
 */
const KEY = 'tyro.returnTo';
const TTL_MS = 30 * 60 * 1000;

/**
 * Only paths inside this site: "/buy?child=1", never "//evil.example" or what
 * browsers read the same way ("/\evil.example", "/<tab>/evil.example")
 */
export const isSafePath = (path: unknown): path is string =>
  typeof path === 'string' &&
  path.startsWith('/') &&
  !path.startsWith('//') &&
  // eslint-disable-next-line no-control-regex
  !/[\\\u0000-\u001f]/.test(path);

/** Pages that would bounce a signed-in person straight back out */
const POINTLESS = ['/login', '/register', '/'];

export const rememberReturnTo = (path: string, now: number = Date.now()) => {
  if (!isSafePath(path) || POINTLESS.includes(path.split('?')[0])) return;
  try {
    sessionStorage.setItem(KEY, JSON.stringify({ path, at: now }));
  } catch {
    // Private mode: they land on their home page, as before
  }
};

/** The remembered destination, still there for the next reader */
export const peekReturnTo = (now: number = Date.now()): string | null => {
  try {
    const raw = sessionStorage.getItem(KEY);
    if (!raw) return null;
    const saved = JSON.parse(raw) as { path?: unknown; at?: unknown };
    if (typeof saved.at !== 'number' || now - saved.at > TTL_MS) return null;
    return isSafePath(saved.path) ? saved.path : null;
  } catch {
    return null;
  }
};

/** They were on their way to book a free trial when asked for an account */
export const headedForTrial = (now: number = Date.now()) =>
  (peekReturnTo(now) ?? '').split('?')[0] === '/trial';

// Signing out swaps the whole layout, so every guarded page is mounted
// afresh as "signed out" for a moment: without this it would send the person
// to /login and remember the page they just left for whoever signs in next.
let signedOutAt = 0;
const SIGN_OUT_GRACE_MS = 5000;

/** Called as a session ends (sign-out, or one that expired) */
export const noteSignOut = (now: number = Date.now()) => {
  signedOutAt = now;
  clearReturnTo();
};

export const justSignedOut = (now: number = Date.now()) =>
  now - signedOutAt < SIGN_OUT_GRACE_MS;

export function clearReturnTo() {
  try {
    sessionStorage.removeItem(KEY);
  } catch {
    // Nothing to clear
  }
}
