import { COUNTRY_ZONES } from '../../lib/clock-zones';
import { usableZone } from '../../lib/clock-for';
import { cityOf, countryName } from '../../lib/clock-names';

export interface ClockChoice {
  zone: string;
  /** "Egypt", or "United States (Chicago)" in a country on several clocks */
  name: string;
  /** What a search looks in: both languages and the city */
  find: string;
}

/** Where most of our families are, in this order; the rest by name */
const FIRST = ['AE', 'EG', 'SA', 'KW', 'QA', 'BH', 'OM', 'JO', 'GB'];

const plain = (text: string) =>
  text
    .normalize('NFD')
    .replace(/[\u0300-\u036f\u064b-\u0652]/g, '')
    .toLowerCase();

export const clockChoices = (language: string): ClockChoice[] => {
  const first = FIRST.length;
  const order = (code: string) =>
    FIRST.includes(code) ? FIRST.indexOf(code) : first;
  return Object.keys(COUNTRY_ZONES)
    .map((code) => ({ code, name: countryName(code, language) }))
    .sort(
      (a, b) =>
        order(a.code) - order(b.code) || a.name.localeCompare(b.name, language),
    )
    .flatMap(({ code, name }) => {
      // One this browser doesn't know can't be shown, nor picked
      const zones = COUNTRY_ZONES[code]
        .map(usableZone)
        .filter((zone) => zone !== null);
      const known = { AE: 'UAE', GB: 'UK', US: 'USA' }[code] ?? '';
      return zones.map((zone) => {
        const city = cityOf(zone);
        return {
          zone,
          name: zones.length > 1 ? `${name} (${city})` : name,
          find: plain(
            [
              name,
              countryName(code, 'en'),
              countryName(code, 'ar'),
              city,
              known,
            ].join(' '),
          ),
        };
      });
    });
};

export const searchChoices = (choices: ClockChoice[], text: string) => {
  const words = plain(text).split(/\s+/).filter(Boolean);
  return choices.filter((choice) =>
    words.every((word) => choice.find.includes(word)),
  );
};
