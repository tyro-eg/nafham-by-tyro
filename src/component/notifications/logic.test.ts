import { describe, expect, it } from 'vitest';

import { itemsOf, type AppNotification } from '../../hooks/useNotifications';
import { headingOf } from './headings';
import { byVoice, mayRing, voiceOf, voiceOfAll, voicesFor } from './voices';

describe('headingOf', () => {
  const now = new Date(2027, 0, 6, 9);
  const at = (day: number, hour = 8) =>
    new Date(2027, 0, day, hour).toISOString();
  const read = (created_at: string) => ({ created_at, read_at: created_at });

  it('puts the unread under New, however old', () => {
    expect(headingOf({ created_at: at(1), read_at: null }, now)).toBe('NEW');
  });

  it('goes by the calendar day, not by 24 hours', () => {
    expect(headingOf(read(at(6, 0)), now)).toBe('TODAY');
    expect(headingOf(read(at(5, 23)), now)).toBe('YESTERDAY');
    expect(headingOf(read(at(1)), now)).toBe('THIS_WEEK');
    expect(headingOf(read(new Date(2026, 11, 30).toISOString()), now)).toBe(
      'EARLIER',
    );
  });
});

describe('voices', () => {
  const of = (...categories: string[]) =>
    categories.map((category) => ({ category }));

  it('makes one sound for several, the most important', () => {
    expect(voiceOfAll(of('pause', 'urgent', 'trial'))).toBe('urgent');
    expect(voiceOfAll([])).toBeUndefined();
    expect(byVoice(of('pause', 'move', 'urgent')).map(voiceOf)).toEqual([
      'urgent',
      'request',
      'pause',
    ]);
  });

  it('rings for a kind it does not know', () => {
    expect(voiceOf({ category: 'something_new' })).toBe('request');
  });

  it('sounds alike for a new tutor and a new student, files and homework', () => {
    expect(of('tutor', 'material', 'payment').map(voiceOf)).toEqual([
      'student',
      'homework',
      'payment',
    ]);
  });

  it('lists to each side the sounds it can hear', () => {
    expect(voicesFor(true)).toContain('rate');
    expect(voicesFor(true)).not.toContain('payment');
    expect(voicesFor(false)).toContain('payment');
    expect(voicesFor(false)).not.toContain('rate');
  });

  it('waits between two sounds, unless the clock was put back', () => {
    expect(mayRing(10_000, 12_000)).toBe(false);
    expect(mayRing(10_000, 14_000)).toBe(true);
    expect(mayRing(10_000, 5_000)).toBe(true);
  });
});

describe('itemsOf', () => {
  const page = (...ids: number[]) => ({
    items: ids.map((id) => ({ id }) as AppNotification),
  });

  it('shows one that moved to the next page once', () => {
    const items = itemsOf([page(5, 4, 3), page(3, 2, 1)]);
    expect(items.map((item) => item.id)).toEqual([5, 4, 3, 2, 1]);
    expect(itemsOf(undefined)).toEqual([]);
  });
});
