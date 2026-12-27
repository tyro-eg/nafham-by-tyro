import { describe, expect, it } from 'vitest';

import { buildNav, NavInput } from './nav-config';
import { findActive, sectionBadge, sectionLink } from './nav-sections';

// Keys stand in for the words
const t = (key: string) => key;

const nav = (over: Partial<NavInput> = {}) =>
  buildNav({
    t,
    role: 'Parent',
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
  it('a parent: seven sections, the family home first', () => {
    expect(keys()).toEqual([
      'home',
      'sessions',
      'requests',
      'schoolwork',
      'tutors',
      'courses',
      'messages',
    ]);
    expect(pages({}, 'home')).toEqual(['/family']);
    expect(pages({}, 'sessions')).toEqual([
      '/my_sessions',
      '/calendar',
      '/family/notes',
    ]);
    expect(pages({}, 'requests')).toEqual(['/requests']);
    expect(pages({}, 'courses')).toEqual(['/my_packages', '/payments']);
    expect(nav().starts.map((s) => s.to)).toEqual(['/trial', '/buy']);
    expect(nav().accountLinks.map((l) => l.to)).toEqual(['/family/settings']);
  });

  it('a student: the same shape, with their requests under Sessions and no notes page', () => {
    const student = { role: 'Student' as const };
    expect(keys(student)).toEqual(keys().filter((k) => k !== 'requests'));
    expect(pages(student, 'home')).toEqual(['/dashboard']);
    expect(pages(student, 'sessions')).toEqual([
      '/my_sessions',
      '/calendar',
      '/requests',
    ]);
    expect(nav(student).accountLinks).toEqual([]);
  });

  it("a family's child neither pays nor buys", () => {
    const child = { role: 'Student' as const, familyChild: true };
    expect(pages(child, 'courses')).toEqual(['/my_packages']);
    expect(nav(child).starts.map((s) => s.to)).toEqual(['/trial']);
  });

  it('a tutor: teaching first, then what is theirs', () => {
    const tutor = { role: 'Tutor' as const };
    expect(keys(tutor)).toEqual([
      'home',
      'sessions',
      'students',
      'requests',
      'messages',
      'schoolwork',
      'availability',
      'salary',
      'profile',
    ]);
    expect(pages(tutor, 'sessions')).toEqual(['/my_sessions']);
    expect(pages(tutor, 'students')).toEqual(['/my_students']);
    expect(pages(tutor, 'requests')).toEqual(['/requests', '/trial_requests']);
    expect(pages(tutor, 'availability')).toEqual([
      '/availability',
      '/availability/preferences',
    ]);
    expect(pages(tutor, 'profile')).toEqual([
      '/my_profile',
      '/account_settings',
    ]);
    expect(nav(tutor).starts).toEqual([]);
    expect(nav(tutor).accountLinks.map((l) => l.to)).toEqual([
      '/account_settings',
    ]);
  });

  it("a tutor's courses are on each student's page, not in the menu", () => {
    const all = nav({ role: 'Tutor' }).sections.flatMap((s) => s.pages);
    expect(all.map((p) => p.to)).not.toContain('/my_packages');
  });

  it('the assistant is under schoolwork, marked as coming soon', () => {
    const schoolwork = nav({ role: 'Tutor' }).sections.find(
      (s) => s.key === 'schoolwork',
    )!;
    expect(schoolwork.pages.at(-1)).toMatchObject({
      to: '/assistant',
      tag: 'NAVIGATION.TUTOR.COMING_SOON',
    });
    expect(pages({}, 'schoolwork')).toEqual(['/homework', '/materials']);
  });

  it('Requests opens where something waits', () => {
    const link = (over: Partial<NavInput>) =>
      sectionLink(
        nav({ role: 'Tutor', ...over }).sections.find(
          (s) => s.key === 'requests',
        )!,
      );
    expect(link({})).toBe('/requests');
    expect(link({ trialsWaiting: 1 })).toBe('/trial_requests');
    expect(link({ trialsWaiting: 1, requestsWaiting: 1 })).toBe('/requests');
    // A student's Sessions keeps opening on the sessions
    const sessions = nav({
      role: 'Student',
      requestsWaiting: 2,
    }).sections.find((s) => s.key === 'sessions')!;
    expect(sectionLink(sessions)).toBe('/my_sessions');
  });

  it('the preferences page belongs to Availability', () => {
    const active = findActive(
      nav({ role: 'Tutor' }).sections,
      '/availability/preferences',
    );
    expect(active?.section.key).toBe('availability');
    expect(active?.page.to).toBe('/availability/preferences');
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
    expect(count('requests')).toBe(5);
    expect(count('students')).toBe(0);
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
