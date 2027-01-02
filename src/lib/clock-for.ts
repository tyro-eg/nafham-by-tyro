import { deviceZone, isZone, offsetOf } from './clock';
import { countryOf } from './clock-names';
import { ALSO } from './clock-zones';

/**
 * A zone by a name this browser can write times in, or null. An older phone
 * may know the place by its old name only (Europe/Kiev), or not at all: one
 * it does not know must never reach a date, which would throw.
 */
export const usableZone = (name: string | null | undefined): string | null => {
  if (!name) return null;
  if (isZone(name)) return name;
  const other = Object.keys(ALSO).find(
    (alias) => ALSO[alias][1] === name && isZone(alias),
  );
  return other ?? null;
};

/** Two zones that always show the same time, whatever they are called */
const sameClock = (one: string, other: string) => {
  const year = new Date().getUTCFullYear();
  return [0, 3, 6, 9].every((month) => {
    const at = new Date(Date.UTC(year, month, 15, 12));
    return offsetOf(one, at) === offsetOf(other, at);
  });
};

/** What /me says about a person's clock */
export interface ClockPerson {
  type?: string;
  /** The country they picked, or null until they do */
  time_zone?: string | null;
  /** Their account's country */
  account_time_zone?: string | null;
}

export interface Clock {
  /** undefined: the device's own */
  zone: string | undefined;
  /**
   * They should say which country it is: the account has none, or the device
   * is somewhere else. Until they do, times stay on the device's clock.
   */
  ask: { account: string | null; device: string } | null;
}

/**
 * Whose time to show a person. `picked` is a choice made in this browser
 * without an account, or by staff signed in as the family, whom the account
 * never asks (their device is not the family's).
 */
export const clockFor = (
  person: ClockPerson | null | undefined,
  { picked, staff = false }: { picked?: string | null; staff?: boolean } = {},
  device = deviceZone(),
): Clock => {
  if (person?.type === 'Tutor') return { zone: undefined, ask: null };
  const chosen = usableZone(picked) ?? (person && usableZone(person.time_zone));
  if (chosen) return { zone: chosen, ask: null };
  if (!person) return { zone: undefined, ask: null };
  // Signed in before the account said anything about its clock
  if (person.account_time_zone === undefined)
    return { zone: undefined, ask: null };

  const account = usableZone(person.account_time_zone);
  if (!account)
    return { zone: undefined, ask: staff ? null : { account: null, device } };
  if (staff) return { zone: account, ask: null };
  // The same country on another of its clocks: the device knows which
  if (countryOf(account) === countryOf(device))
    return { zone: undefined, ask: null };
  if (sameClock(account, device)) return { zone: account, ask: null };
  return { zone: undefined, ask: { account, device } };
};
