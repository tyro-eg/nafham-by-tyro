import { describe, expect, it } from 'vitest';

import { buildNav, NavInput } from './nav-config';
import { sectionBadge } from './nav-sections';

// Keys stand in for the words
const t = (key: string) => key;

const nav = (over: Partial<NavInput> = {}) =>
  buildNav({
    t,
    role: 'Parent',
    userId: 7,
    familyChild: false,
    chat: true,
    unread: 0,
    requestsWaiting: 0,
    trialsWaiting: 0,
    ...over,
  });

const keys = (over: Partial<NavInput> = {}) =>
  nav(over).sections.map((s) => s.key);
const pages = (over: Partial<NavInput>, key: string) =>
  nav(over)
    .sections.find((s) => s.key === key)
    ?.pages.map((p) => p.to);

describe('buildNav', () => {
  it('a parent: six sections, the family home first', () => {
    expect(keys()).toEqual([
      'home',
      'sessions',
      'schoolwork',
      'tutors',
      'courses',
      'messages',
    ]);
    expect(pages({}, 'home')).toEqual(['/family']);
    expect(pages({}, 'sessions')).toEqual([
      '/my_sessions',
      '/calendar',
      '/requests',
      '/family/notes',
    ]);
    expect(pages({}, 'courses')).toEqual(['/my_packages', '/payments']);
    expect(nav().starts.map((s) => s.to)).toEqual(['/trial', '/buy']);
    expect(nav().accountLinks.map((l) => l.to)).toEqual(['/family/settings']);
  });

  it('a student: the same shape, their own home and no notes page', () => {
    const student = { role: 'Student' as const };
    expect(keys(student)).toEqual(keys());
    expect(pages(student, 'home')).toEqual(['/dashboard']);
    expect(pages(student, 'sessions')).not.toContain('/family/notes');
    expect(nav(student).accountLinks).toEqual([]);
  });

  it("a family's child neither pays nor buys", () => {
    const child = { role: 'Student' as const, familyChild: true };
    expect(pages(child, 'courses')).toEqual(['/my_packages']);
    expect(nav(child).starts.map((s) => s.to)).toEqual(['/trial']);
  });

  it('a tutor: seven sections, no New course, profile and settings', () => {
    const tutor = { role: 'Tutor' as const };
    expect(keys(tutor)).toEqual([
      'home',
      'schedule',
      'students',
      'schoolwork',
      'assistant',
      'messages',
      'salary',
    ]);
    expect(pages(tutor, 'schedule')).toEqual([
      '/my_sessions',
      '/calendar',
      '/availability',
      '/requests',
    ]);
    expect(pages(tutor, 'students')).toEqual([
      '/my_students',
      '/trial_requests',
      '/my_packages',
    ]);
    expect(nav(tutor).starts).toEqual([]);
    expect(nav(tutor).accountLinks.map((l) => l.to)).toEqual([
      '/profile/7',
      '/account_settings',
    ]);
  });

  it('no Messages until chat is set up', () => {
    expect(keys({ chat: false })).not.toContain('messages');
    expect(keys({ role: 'Tutor', chat: false })).not.toContain('messages');
  });

  it('counts what waits on each section', () => {
    const tutor = nav({
      role: 'Tutor',
      requestsWaiting: 2,
      trialsWaiting: 3,
      unread: 4,
    });
    const count = (key: string) =>
      sectionBadge(tutor.sections.find((s) => s.key === key)!);
    expect(count('schedule')).toBe(2);
    expect(count('students')).toBe(3);
    expect(count('messages')).toBe(4);
    expect(count('home')).toBe(0);
  });

  it('every page is in one section only', () => {
    (['Parent', 'Student', 'Tutor'] as const).forEach((role) => {
      const all = nav({ role }).sections.flatMap((s) =>
        s.pages.map((p) => p.to),
      );
      expect(new Set(all).size).toBe(all.length);
    });
  });
});
