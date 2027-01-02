/**
 * What people call the time of a country, in English and Arabic: "UAE time",
 * never "Asia/Dubai".
 */
import { clockZone, offsetOf } from './clock';
import { ALSO, COUNTRY_ZONES } from './clock-zones';

/** [country, zone] as the table knows a zone, or null (UTC, an unknown name) */
const known = (timeZone: string): [string, string] | null => {
  if (ALSO[timeZone]) return ALSO[timeZone];
  const country = Object.keys(COUNTRY_ZONES).find((code) =>
    COUNTRY_ZONES[code].includes(timeZone),
  );
  return country ? [country, timeZone] : null;
};

export const countryOf = (timeZone: string) => known(timeZone)?.[0] ?? null;

/** What people call the country's time, where it isn't the country's name */
const SHORT: Record<string, Record<string, string>> = {
  en: { AE: 'UAE', SA: 'Saudi', GB: 'UK', US: 'US', PS: 'Palestine' },
  ar: {
    AE: 'الإمارات',
    SA: 'السعودية',
    GB: 'بريطانيا',
    US: 'أمريكا',
    PS: 'فلسطين',
  },
};

const WITH_THE = ['AE', 'GB', 'US', 'NL', 'PH', 'BS', 'GM', 'KM', 'MV', 'CZ'];

/** "United Arab Emirates" / "الإمارات العربية المتحدة" */
export const countryName = (code: string, language: string) => {
  try {
    return (
      new Intl.DisplayNames([language], { type: 'region' }).of(code) ?? code
    );
  } catch {
    return code;
  }
};

const isArabic = (language: string) => language.startsWith('ar');
/** "Chicago", "New York" */
export const cityOf = (timeZone: string) =>
  (timeZone.split('/').pop() ?? timeZone).replace(/_/g, ' ');

/** "UAE", "Egypt", "US (Chicago)": what goes before "time" and on a chip */
export const zoneShortName = (timeZone: string, language: string) => {
  const place = known(timeZone);
  if (!place) return cityOf(timeZone);
  const [country, clock] = place;
  const name =
    SHORT[isArabic(language) ? 'ar' : 'en'][country] ??
    countryName(country, language);
  // A country on several clocks says which, unless it is the main one's only
  return COUNTRY_ZONES[country].length > 1
    ? `${name} (${cityOf(clock)})`
    : name;
};

/** "the UAE", "Egypt", "Saudi Arabia": where the family's time is */
export const zonePlace = (timeZone: string, language: string) => {
  const country = countryOf(timeZone);
  if (!country) return cityOf(timeZone);
  if (isArabic(language))
    return SHORT.ar[country] ?? countryName(country, language);
  const name = ['AE', 'GB', 'US'].includes(country)
    ? SHORT.en[country]
    : countryName(country, language);
  return WITH_THE.includes(country) ? `the ${name}` : name;
};

/** "GMT+4", "GMT+5:30": at `at`, since Egypt and others change their clocks */
export const zoneOffset = (timeZone: string, at: Date = new Date()) => {
  const minutes = offsetOf(timeZone, at);
  if (minutes === 0) return 'GMT';
  const [hours, rest] = [
    Math.floor(Math.abs(minutes) / 60),
    Math.abs(minutes) % 60,
  ];
  return `GMT${minutes < 0 ? '-' : '+'}${hours}${rest ? `:${String(rest).padStart(2, '0')}` : ''}`;
};

/** "UAE time" / "توقيت الإمارات" */
export const zoneTime = (timeZone: string, language: string) => {
  const name = zoneShortName(timeZone, language);
  return isArabic(language) ? `توقيت ${name}` : `${name} time`;
};

/** "UAE time (GMT+4)", for the zone on screen unless another is given */
export const clockLabel = (language: string, timeZone = clockZone()) =>
  `${zoneTime(timeZone, language)} (${zoneOffset(timeZone)})`;

/** "UAE time", for the zone on screen */
export const clockName = (language: string) => zoneTime(clockZone(), language);

/** "Fri, 1 Jan, 1:00 PM (Egypt time)": a time named with whose it is */
export const withClock = (text: string, language: string) =>
  `${text} (${clockName(language)})`;
