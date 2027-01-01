/**
 * How often a tutor's bell asks the server: every 30 seconds in the tab in front.
 * Of the tabs behind, one keeps that pace, so a sound and a pop-up still come
 * on time, and the others ask every 5 minutes. When that one is closed,
 * another takes over by itself (the browser's locks). As Nafham System does.
 */
const EVERY = 30_000;
const BEHIND = 5 * 60_000;

let keepsPace = false;
let asked = false;

const askToKeepPace = () => {
  if (asked) return;
  asked = true;
  // An old browser without locks: every tab keeps the pace
  if (!navigator.locks) {
    keepsPace = true;
    return;
  }
  navigator.locks
    .request('nafham-website-bell', () => {
      keepsPace = true;
      // Held until the tab closes
      return new Promise<never>(() => undefined);
    })
    .catch(() => {
      keepsPace = true;
    });
};

export const checkEvery = (): number => {
  askToKeepPace();
  return document.hidden && !keepsPace ? BEHIND : EVERY;
};
