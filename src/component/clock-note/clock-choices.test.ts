import { describe, expect, it } from 'vitest';
import { clockChoices, searchChoices } from './clock-choices';

describe('the countries to pick from', () => {
  const choices = clockChoices('en');
  it('starts with where most families are', () => {
    expect(choices.slice(0, 3).map((c) => c.zone)).toEqual([
      'Asia/Dubai',
      'Africa/Cairo',
      'Asia/Riyadh',
    ]);
  });
  it('is found in either language, by city, or by the short name', () => {
    const found = (text: string) =>
      searchChoices(choices, text).map((c) => c.zone);
    expect(found('egy')).toContain('Africa/Cairo');
    expect(found('مصر')).toEqual(['Africa/Cairo']);
    expect(found('uae')).toEqual(['Asia/Dubai']);
    expect(found('chicago')).toEqual(['America/Chicago']);
    expect(found('nowhere at all')).toEqual([]);
  });
});
