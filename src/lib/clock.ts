/**
 * Whose time the lesson times on the website are in (31 Dec 2026). A family
 * reads them in the country on their account, or the one they picked with
 * "Change country"; tutors and visitors on the clock of their device. Only
 * what is shown changes: a booked lesson stays at the same moment.
 *
 * The zone is set once, by App, before anything is drawn, and every helper
 * that writes a day or a time reads it from here. With none set they all go
 * by the device, as before. What a zone is called is in clock-names, and
 * whose it should be in clock-for.
 */

const CAIRO = 'Africa/Cairo';

let zone: string | undefined;

/** App only: undefined follows the device */
export const setClockZone = (next: string | undefined) => {
  zone = next;
};

export const deviceZone = () =>
  Intl.DateTimeFormat().resolvedOptions().timeZone || CAIRO;

/** The zone the times on screen are in, as the server wants it (IANA) */
export const clockZone = () => zone ?? deviceZone();

/** The same for writing a time here: undefined when it is the device's own */
export const shownZone = () => zone;

/** Date formatting options that write on the family's clock */
export const onClock = (
  options: Intl.DateTimeFormatOptions = {},
): Intl.DateTimeFormatOptions =>
  zone ? { ...options, timeZone: zone } : options;

const readers = new Map<string, Intl.DateTimeFormat>();
/** Reads a zone's wall clock; kept, as making one is slow in a long list */
const readerOf = (timeZone: string) => {
  let reader = readers.get(timeZone);
  if (!reader) {
    reader = new Intl.DateTimeFormat('en-US', {
      timeZone,
      hourCycle: 'h23',
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
      hour: 'numeric',
      minute: 'numeric',
      second: 'numeric',
    });
    readers.set(timeZone, reader);
  }
  return reader;
};

/** How far a zone is ahead of UTC at an instant, in minutes */
export const offsetOf = (timeZone: string, at: Date = new Date()) => {
  const parts = readerOf(timeZone).formatToParts(at);
  const get = (type: string) =>
    Number(parts.find((part) => part.type === type)?.value);
  const wall = Date.UTC(
    get('year'),
    get('month') - 1,
    get('day'),
    get('hour'),
    get('minute'),
    get('second'),
  );
  return Math.round((wall - Math.floor(at.getTime() / 1000) * 1000) / 60_000);
};

/**
 * A Date whose own fields (getHours, date-fns format, a calendar cell) read
 * what the family's clock shows at that instant. For drawing only: as an
 * instant it is another moment, so never send it or compare it with one.
 */
export const zoned = (instant: string | number | Date = new Date()): Date => {
  const at = new Date(instant);
  if (!zone || Number.isNaN(at.getTime())) return at;
  const wall = new Date(at.getTime() + offsetOf(zone, at) * 60_000);
  return new Date(
    wall.getUTCFullYear(),
    wall.getUTCMonth(),
    wall.getUTCDate(),
    wall.getUTCHours(),
    wall.getUTCMinutes(),
    wall.getUTCSeconds(),
    wall.getUTCMilliseconds(),
  );
};

/** The instant at which the family's clock shows a Date's own fields */
export const unzoned = (wall: Date): Date => {
  if (!zone) return wall;
  const fields = Date.UTC(
    wall.getFullYear(),
    wall.getMonth(),
    wall.getDate(),
    wall.getHours(),
    wall.getMinutes(),
    wall.getSeconds(),
    wall.getMilliseconds(),
  );
  const guess = fields - offsetOf(zone, new Date(fields)) * 60_000;
  // Again at the answer: the clocks may change between the two
  return new Date(fields - offsetOf(zone, new Date(guess)) * 60_000);
};

/** Whether this browser can write times in a zone */
export const isZone = (name: string) => {
  try {
    new Intl.DateTimeFormat('en', { timeZone: name });
    return true;
  } catch {
    return false;
  }
};
