import { FC } from 'react';
import { Alert } from '@mui/material';
import { useTranslation } from 'react-i18next';

import type { SessionType } from '../../assets/types';

interface PolicyNoticeProps {
  session: SessionType;
  /** What the viewer is about to do */
  change: 'cancel' | 'move';
}

/**
 * What changing the lesson now means for the course's hours, shown before the
 * viewer confirms (session.change_terms). Nothing is charged or given by
 * itself: a late change, or cancelling a session over 2 hours, is for the team
 * to decide about; any other is free for the family.
 */
const PolicyNotice: FC<PolicyNoticeProps> = ({ session, change }) => {
  const { t } = useTranslation();
  const terms = session.change_terms;
  if (!terms || session.session_type === 'trial') return null;

  const late = terms.charge || terms.compensation;
  if (terms.team_decides && (change === 'cancel' || late)) {
    const side = terms.side === 'family' ? 'FAMILY' : 'TUTOR';
    return (
      <Alert severity="warning" className="policy-notice">
        {t(
          `SESSION_CHANGES.POLICY.TEAM_DECIDES_${side}${change === 'move' ? '_MOVE' : ''}`,
        )}
      </Alert>
    );
  }

  if (terms.side !== 'family') return null;
  return (
    <Alert severity="info" className="policy-notice">
      {t(
        `SESSION_CHANGES.POLICY.FAMILY_FREE_${change === 'move' ? 'MOVE' : 'CANCEL'}`,
      )}
      <br />
      <small>{t('SESSION_CHANGES.POLICY.FAMILY_RULES')}</small>
    </Alert>
  );
};

export default PolicyNotice;
