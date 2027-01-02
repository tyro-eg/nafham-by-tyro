import { afterEach, describe, expect, it, vi } from 'vitest';
import { clockFor, usableZone } from './clock-for';
import { clockChoices } from '../component/clock-note/clock-choices';
import { isZone } from './clock';
import { ALSO, COUNTRY_ZONES } from './clock-zones';

/** A browser that does not know these zones */
const withoutZones = (...missing: string[]) => {
  const Real = Intl.DateTimeFormat;
  vi.spyOn(Intl, 'DateTimeFormat').mockImplementation(function (
    locale?: unknown,
    options?: Intl.DateTimeFormatOptions,
  ) {
    if (options?.timeZone && missing.includes(options.timeZone))
      throw new RangeError('Invalid time zone');
    return new Real(locale as string, options);
  } as never);
};

afterEach(() => vi.restoreAllMocks());

describe('an older phone that does not know a zone', () => {
  const parent = { type: 'Parent', account_time_zone: 'Africa/Cairo' };

  it('goes by its old name when it knows that one', () => {
    withoutZones('Europe/Kyiv');
    expect(usableZone('Europe/Kyiv')).toBe('Europe/Kiev');
    expect(
      clockFor({ ...parent, time_zone: 'Europe/Kyiv' }, {}, 'Africa/Cairo'),
    ).toEqual({ zone: 'Europe/Kiev', ask: null });
  });

  it('never gives the page a zone it would throw on', () => {
    for (const bad of ['Nowhere/City', 'x', '', 'America/Nowhere']) {
      const person = { ...parent, time_zone: bad };
      // As if never picked: the account agrees with the device
      expect(clockFor(person, {}, 'Africa/Cairo')).toEqual({
        zone: undefined,
        ask: null,
      });
      expect(clockFor(null, { picked: bad }, 'Asia/Dubai').zone).toBe(
        undefined,
      );
      expect(
        clockFor(
          { type: 'Parent', time_zone: null, account_time_zone: bad },
          {},
          'Asia/Dubai',
        ).ask,
      ).toEqual({ account: null, device: 'Asia/Dubai' });
    }
  });

  it('is offered only countries it can show', () => {
    withoutZones('America/Coyhaique', 'Asia/Dubai');
    const zones = clockChoices('en').map((choice) => choice.zone);
    expect(zones).not.toContain('America/Coyhaique');
    expect(zones.every(isZone)).toBe(true);
    expect(zones.length).toBeGreaterThan(290);
  });
});

describe('the table of countries', () => {
  it('has each zone once, and every other name leads to one of them', () => {
    const all = Object.values(COUNTRY_ZONES).flat();
    expect(new Set(all).size).toBe(all.length);
    for (const [name, [country, zone]] of Object.entries(ALSO)) {
      expect(COUNTRY_ZONES[country], name).toContain(zone);
      expect(all, name).not.toContain(name);
    }
  });
});
