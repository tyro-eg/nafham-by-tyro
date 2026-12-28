import { FC } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, IconButton } from '@mui/material';
import { Close, PauseCircleRounded } from '@mui/icons-material';

import { childHeaders } from '../../hooks/useFreezes';
import PauseForm from '../../component/pause-form/pause-form.component';
import { usePauseForm } from '../../component/pause-form/usePauseForm';
import type { Package } from '../../assets/types';
import { useAppSelector } from '../../redux/store';
import { selectCurrentUser } from '../../redux/user/user.selectors';

import './freeze-package-modal.styles.scss';

interface FreezePackageModalProps {
  packageData: Package;
  handleClose: () => void;
}

/** Pause a course from My courses (usePauseForm; the chat uses the same form) */
const FreezePackageModal: FC<FreezePackageModalProps> = ({
  packageData,
  handleClose,
}) => {
  const { t } = useTranslation();
  const currentUser = useAppSelector(selectCurrentUser);
  const form = usePauseForm({
    packageId: packageData.id,
    // A parent pauses for the package's child, even on "All children"
    headers: childHeaders(currentUser?.type, packageData.student?.id),
    onDone: handleClose,
  });

  return (
    <div className="freeze-modal">
      <header className="freeze-modal__header">
        <div className="freeze-modal__icon">
          <PauseCircleRounded />
        </div>
        <div className="freeze-modal__heading">
          <h4 className="freeze-modal__title">
            {t('SESSION_CHANGES.FREEZE.TITLE')}
          </h4>
          <p className="freeze-modal__subtitle">
            {t('SESSION_CHANGES.FREEZE.TEXT', {
              course: packageData.grade_subject.full_course_name,
              tutor: packageData.tutor.first_name,
              min: form.minDays,
              max: form.maxDays,
              hold: form.holdMaxDays,
            })}
          </p>
        </div>
        <IconButton
          aria-label={t('SESSION_CHANGES.CLOSE')}
          className="freeze-modal__close"
          onClick={handleClose}
        >
          <Close />
        </IconButton>
      </header>

      <PauseForm form={form} />

      <footer className="freeze-modal__footer">
        <Button
          variant="outlined"
          onClick={handleClose}
          disabled={form.sending}
        >
          {t('SESSION_CHANGES.CLOSE')}
        </Button>
        <Button
          variant="contained"
          onClick={form.submit}
          disabled={!form.ready || form.sending}
        >
          {t('SESSION_CHANGES.FREEZE.SUBMIT')}
        </Button>
      </footer>
    </div>
  );
};

export default FreezePackageModal;
