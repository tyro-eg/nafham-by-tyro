/**
 * The country picked for lesson times in this tab without an account to keep
 * it on: a visitor trying the free trial, or staff signed in as a family.
 * Gone when the session ends (lib/session-storage).
 */
export const CLOCK_PICK_KEY = 'nafham.clockPick';

export const getClockPick = (): string | null => {
  try {
    return sessionStorage.getItem(CLOCK_PICK_KEY);
  } catch {
    return null;
  }
};

export const setClockPick = (zone: string) => {
  try {
    sessionStorage.setItem(CLOCK_PICK_KEY, zone);
  } catch {
    // Storage blocked: times stay on the device's clock
  }
};

export const clearClockPick = () => {
  try {
    sessionStorage.removeItem(CLOCK_PICK_KEY);
  } catch {
    // Nothing to clear
  }
};
