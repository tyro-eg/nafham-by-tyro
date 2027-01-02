import { afterEach, describe, expect, it } from 'vitest';
import { offsetOf, onClock, setClockZone, unzoned, zoned } from './clock';
import {
  clockLabel,
  withClock,
  zonePlace,
  zoneShortName,
  zoneTime,
} from './clock-names';
import { clockFor } from './clock-for';

const WINTER = new Date('2027-01-01T14:00:00Z');
const SUMMER = new Date('2027-07-01T14:00:00Z');
const read = (at: Date) =>
  at.toLocaleTimeString(
    'en-u-nu-latn',
    onClock({ hour: 'numeric', minute: '2-digit' }),
  );

afterEach(() => setClockZone(undefined));

describe('the same lesson on two clocks', () => {
  it('is 6 PM in the UAE and 4 PM in Egypt in winter, 5 PM in summer', () => {
    setClockZone('Asia/Dubai');
    expect(read(WINTER)).toMatch(/^6:00\sPM$/);
    setClockZone('Africa/Cairo');
    expect(read(WINTER)).toMatch(/^4:00\sPM$/);
    expect(read(SUMMER)).toMatch(/^5:00\sPM$/);
    expect(offsetOf('Africa/Cairo', SUMMER)).toBe(180);
  });

  it('reads and writes the fields of the family clock, whatever the device', () => {
    for (const zone of ['Asia/Dubai', 'America/New_York', 'Asia/Kolkata']) {
      setClockZone(zone);
      for (const at of [WINTER, SUMMER])
        expect(unzoned(zoned(at)).getTime()).toBe(at.getTime());
    }
    setClockZone('Asia/Dubai');
    expect(zoned(WINTER).getHours()).toBe(18);
    setClockZone('Pacific/Auckland');
    expect(zoned(WINTER).getDate()).toBe(2);
  });
});

describe('what it is called', () => {
  it('names the country, never the raw zone', () => {
    expect(zoneTime('Asia/Dubai', 'en')).toBe('UAE time');
    expect(zoneTime('Africa/Cairo', 'en')).toBe('Egypt time');
    expect(zoneTime('Asia/Riyadh', 'en')).toBe('Saudi time');
    expect(zoneTime('Asia/Dubai', 'ar')).toBe('توقيت الإمارات');
    expect(zoneShortName('Asia/Dubai', 'en-u-nu-latn')).toBe('UAE');
    expect(zonePlace('Asia/Dubai', 'en')).toBe('the UAE');
    expect(zonePlace('Asia/Riyadh', 'en')).toBe('Saudi Arabia');
    expect(clockLabel('en', 'Asia/Dubai')).toBe('UAE time (GMT+4)');
    setClockZone('Africa/Cairo');
    expect(withClock('1:00 PM', 'en')).toBe('1:00 PM (Egypt time)');
  });
});

describe('whose clock it is', () => {
  const parent = { type: 'Parent', time_zone: null };

  it('follows the country picked, else the account when the device agrees', () => {
    expect(
      clockFor({ ...parent, time_zone: 'Asia/Dubai' }, {}, 'Africa/Cairo'),
    ).toEqual({ zone: 'Asia/Dubai', ask: null });
    expect(
      clockFor({ ...parent, account_time_zone: 'Asia/Dubai' }, {}, 'Asia/Dubai')
        .ask,
    ).toBeNull();
  });

  it('asks when the account has no country or the device is elsewhere', () => {
    expect(
      clockFor({ ...parent, account_time_zone: null }, {}, 'Africa/Cairo').ask,
    ).toEqual({ account: null, device: 'Africa/Cairo' });
    expect(
      clockFor(
        { ...parent, account_time_zone: 'Asia/Dubai' },
        {},
        'Africa/Cairo',
      ),
    ).toEqual({
      zone: undefined,
      ask: { account: 'Asia/Dubai', device: 'Africa/Cairo' },
    });
  });

  it('never asks staff, a tutor or a visitor', () => {
    const abroad = { ...parent, account_time_zone: 'Asia/Dubai' };
    expect(clockFor(abroad, { staff: true }, 'Africa/Cairo')).toEqual({
      zone: 'Asia/Dubai',
      ask: null,
    });
    expect(
      clockFor({ type: 'Tutor', account_time_zone: null }, {}, 'Africa/Cairo'),
    ).toEqual({ zone: undefined, ask: null });
    expect(clockFor(null, { picked: 'Asia/Dubai' }, 'Africa/Cairo').zone).toBe(
      'Asia/Dubai',
    );
  });
});
