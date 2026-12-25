import { FC } from 'react';
import { Alert } from '@mui/material';
import { useTranslation } from 'react-i18next';

import type { SessionType } from '../../assets/types';
import { policyNotice, type ChangeKind } from './change-terms';

interface PolicyNoticeProps {
  session: SessionType;
  /** What the viewer is about to do */
  change: ChangeKind;
}

/** What the change means for the course's hours, shown before they confirm */
const PolicyNotice: FC<PolicyNoticeProps> = ({ session, change }) => {
  const { t } = useTranslation();
  const notice = policyNotice(session, change);
  if (!notice) return null;

  return (
    <Alert severity={notice.tone} className="policy-notice">
      {t(notice.key)}
      {notice.rulesKey && (
        <>
          <br />
          <small>{t(notice.rulesKey)}</small>
        </>
      )}
    </Alert>
  );
};

export default PolicyNotice;
