import type { FC } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@mui/material';
import { CloudOffRounded } from '@mui/icons-material';

const LoadError: FC<{ onRetry: () => void; retrying: boolean }> = ({
  onRetry,
  retrying,
}) => {
  const { t } = useTranslation();
  return (
    <div className="sal-error" role="alert">
      <CloudOffRounded aria-hidden="true" />
      <p>{t('MY_SALARY.LOAD_ERROR')}</p>
      <Button variant="outlined" onClick={onRetry} disabled={retrying}>
        {t('MY_SALARY.RETRY')}
      </Button>
    </div>
  );
};

export default LoadError;
