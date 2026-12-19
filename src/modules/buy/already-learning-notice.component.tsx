import { FC } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, Button } from '@mui/material';

import type { FamilyPackage } from '../../hooks/useFamily';

interface AlreadyLearningNoticeProps {
  studentName: string;
  pkg: FamilyPackage;
  /** A renew button in the notice; left out when the step's own button renews */
  onRenew?: () => void;
}

/**
 * Under the course step's dropdowns: the child already learns this field
 * (17 Dec 2026: any grade, any tutor), so the only way on is renewing that
 * package; the server refuses a new one.
 */
const AlreadyLearningNotice: FC<AlreadyLearningNoticeProps> = ({
  studentName,
  pkg,
  onRenew,
}) => {
  const { t } = useTranslation();
  return (
    <Alert
      severity="info"
      className="buy-already"
      action={
        onRenew && (
          <Button size="small" onClick={onRenew}>
            {t('BUY.WHAT.RENEW', { tutor: pkg.tutor_name })}
          </Button>
        )
      }
    >
      {t('BUY.WHAT.ALREADY', {
        name: studentName,
        tutor: pkg.tutor_name,
        hours: pkg.hours_left,
      })}
    </Alert>
  );
};

export default AlreadyLearningNotice;
