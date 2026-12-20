import { describe, expect, it } from 'vitest';

import {
  findActive,
  NavSection,
  pageMatch,
  sectionBadge,
  showsTabs,
  withPages,
} from './nav-sections';

const sections: NavSection[] = [
  {
    key: 'home',
    label: 'Home',
    icon: null,
    pages: [{ to: '/family', label: 'Home', exact: true }],
  },
  {
    key: 'sessions',
    label: 'Sessions',
    icon: null,
    pages: [
      { to: '/my_sessions', label: 'Sessions' },
      { to: '/calendar', label: 'Calendar' },
      { to: '/requests', label: 'Requests', badge: 2 },
      { to: '/family/notes', label: 'Notes' },
    ],
  },
  {
    key: 'schoolwork',
    label: 'Schoolwork',
    icon: null,
    pages: [
      { to: '/homework', label: 'Homework', badge: 1 },
      { to: '/materials', label: 'Materials' },
    ],
  },
  { key: 'empty', label: 'Empty', icon: null, pages: [] },
];

describe('pageMatch', () => {
  it('matches the page and the pages under it', () => {
    expect(pageMatch({ to: '/homework', label: '' }, '/homework')).toBe(10);
    expect(pageMatch({ to: '/homework', label: '' }, '/homework/abc')).toBe(9);
    expect(pageMatch({ to: '/homework', label: '' }, '/homework/')).toBe(10);
  });

  it('does not match a longer word that only starts the same', () => {
    expect(pageMatch({ to: '/home', label: '' }, '/homework')).toBe(0);
  });

  it('an exact page matches only itself', () => {
    const home = { to: '/family', label: '', exact: true };
    expect(pageMatch(home, '/family')).toBeGreaterThan(0);
    expect(pageMatch(home, '/family/settings')).toBe(0);
  });
});

describe('findActive', () => {
  it('finds the section of a page', () => {
    expect(findActive(sections, '/calendar')?.section.key).toBe('sessions');
    expect(findActive(sections, '/homework/12')?.page.to).toBe('/homework');
  });

  it('prefers the closest page over a shorter one', () => {
    expect(findActive(sections, '/family/notes')?.section.key).toBe('sessions');
    expect(findActive(sections, '/family')?.section.key).toBe('home');
  });

  it('is empty for a page outside the menu', () => {
    expect(findActive(sections, '/family/settings')).toBeNull();
    expect(findActive(sections, '/profile/3')).toBeNull();
  });
});

describe('showsTabs', () => {
  it('shows on a page of a section with several pages', () => {
    expect(showsTabs(findActive(sections, '/calendar'))).toBe(true);
    expect(showsTabs(findActive(sections, '/homework'))).toBe(true);
  });

  it('not on a page under one (a homework, a payment result)', () => {
    const active = findActive(sections, '/homework/12');
    expect(active?.section.key).toBe('schoolwork');
    expect(active?.onPage).toBe(false);
    expect(showsTabs(active)).toBe(false);
  });

  it('not for a one-page section or outside the menu', () => {
    expect(showsTabs(findActive(sections, '/family'))).toBe(false);
    expect(showsTabs(findActive(sections, '/profile/3'))).toBe(false);
  });
});

describe('sectionBadge and withPages', () => {
  it('adds up what is waiting on the pages', () => {
    expect(sectionBadge(sections[1])).toBe(2);
    expect(sectionBadge(sections[0])).toBe(0);
  });

  it('drops a section with no pages', () => {
    expect(withPages(sections).map((s) => s.key)).toEqual([
      'home',
      'sessions',
      'schoolwork',
    ]);
  });
});
