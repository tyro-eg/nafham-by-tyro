import type { SessionType } from '../../assets/types';

export type ChangeKind = 'cancel' | 'move';

export interface PolicyNoticeText {
  /** warning when the team decides; info when it is free */
  tone: 'warning' | 'info';
  key: string;
  /** The rule in short, under the sentence; none when the team decides */
  rulesKey?: string;
}

/**
 * What changing a lesson now means for the course's hours, as the backend
 * works it out for this viewer (session.change_terms). Nothing is charged or
 * given by itself: a late change, or cancelling a session over 2 hours, is for
 * the team to decide about; any other is free for the family. Null when there
 * is nothing to say. The app has the same rule (src/shared/change-terms.ts).
 */
export const policyNotice = (
  session: Pick<SessionType, 'change_terms' | 'session_type'>,
  change: ChangeKind,
): PolicyNoticeText | null => {
  const terms = session.change_terms;
  // Only a package lesson has hours at stake
  if (!terms || session.session_type !== 'regular') return null;

  const late = terms.charge || terms.compensation;
  if (terms.team_decides && (change === 'cancel' || late)) {
    const side = terms.side === 'family' ? 'FAMILY' : 'TUTOR';
    return {
      tone: 'warning',
      key: `SESSION_CHANGES.POLICY.TEAM_DECIDES_${side}${change === 'move' ? '_MOVE' : ''}`,
    };
  }

  if (terms.side !== 'family') return null;
  return {
    tone: 'info',
    key: `SESSION_CHANGES.POLICY.FAMILY_FREE_${change === 'move' ? 'MOVE' : 'CANCEL'}`,
    rulesKey: 'SESSION_CHANGES.POLICY.FAMILY_RULES',
  };
};
