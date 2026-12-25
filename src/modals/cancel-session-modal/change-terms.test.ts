import { describe, expect, it } from 'vitest';

import ar from '../../component/i18next/locales/ar/translation.json';
import en from '../../component/i18next/locales/en/translation.json';
import type { SessionType } from '../../assets/types';
import { policyNotice, type ChangeKind } from './change-terms';

type Terms = NonNullable<SessionType['change_terms']>;

const lesson = (
  terms: Partial<Terms>,
  session_type: SessionType['session_type'] = 'regular',
) => ({
  session_type,
  change_terms: {
    side: 'family',
    notice_hours: 30,
    hours: 0,
    percent: 0,
    charge: false,
    compensation: false,
    team_decides: false,
    ...terms,
  } as Terms,
});
const late = { charge: true, team_decides: true };
const key = (session: ReturnType<typeof lesson>, change: ChangeKind) =>
  policyNotice(session, change)?.key.replace('SESSION_CHANGES.POLICY.', '');

describe('policyNotice', () => {
  it('a late change is for the team to decide, on both sides', () => {
    expect(key(lesson(late), 'cancel')).toBe('TEAM_DECIDES_FAMILY');
    expect(key(lesson(late), 'move')).toBe('TEAM_DECIDES_FAMILY_MOVE');
    const tutor = lesson({
      side: 'tutor',
      compensation: true,
      team_decides: true,
    });
    expect(key(tutor, 'cancel')).toBe('TEAM_DECIDES_TUTOR');
    expect(key(tutor, 'move')).toBe('TEAM_DECIDES_TUTOR_MOVE');
  });

  it('a long session early: cancelling is for the team, moving is free', () => {
    const long = lesson({ team_decides: true });
    expect(key(long, 'cancel')).toBe('TEAM_DECIDES_FAMILY');
    expect(key(long, 'move')).toBe('FAMILY_FREE_MOVE');
  });

  it('early is free for the family, and nothing to say to the tutor', () => {
    expect(key(lesson({}), 'cancel')).toBe('FAMILY_FREE_CANCEL');
    expect(policyNotice(lesson({ side: 'tutor' }), 'cancel')).toBeNull();
  });

  it('says nothing about a trial or a group lesson', () => {
    expect(policyNotice(lesson(late, 'trial'), 'cancel')).toBeNull();
    expect(policyNotice(lesson({}, 'group'), 'cancel')).toBeNull();
  });

  it('has its words in both languages', () => {
    const words = [
      policyNotice(lesson(late), 'cancel'),
      policyNotice(lesson(late), 'move'),
      policyNotice(lesson({}), 'cancel'),
      policyNotice(lesson({}), 'move'),
    ].flatMap((notice) => [notice?.key, notice?.rulesKey]);
    words
      .filter((word): word is string => !!word)
      .map((word) => word.split('.')[2])
      .forEach((name) => {
        expect(en.SESSION_CHANGES.POLICY).toHaveProperty(name);
        expect(ar.SESSION_CHANGES.POLICY).toHaveProperty(name);
      });
  });
});
