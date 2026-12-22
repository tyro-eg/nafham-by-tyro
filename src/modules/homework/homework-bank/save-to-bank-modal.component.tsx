import { FC, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, Button, IconButton, MenuItem, TextField } from '@mui/material';
import { Close, Inventory2Rounded } from '@mui/icons-material';

import {
  useBankCategories,
  useSaveToBank,
} from '../../../hooks/useHomeworkBank';
import {
  assignmentErrorMessage,
  type Assignment,
} from '../../../hooks/useAssignments';
import { snackActions } from '../../../assets/utils/toaster';

import '../../../modals/assign-homework-modal/assign-homework-modal.styles.scss';

interface SaveToBankModalProps {
  assignment: Assignment;
  handleClose: () => void;
}

const NONE = '';

/**
 * "Save to bank" on a homework's page: a bank copy of it (title,
 * instructions, course, rubric, late setting and files), in a category if
 * the tutor picks one
 */
const SaveToBankModal: FC<SaveToBankModalProps> = ({
  assignment,
  handleClose,
}) => {
  const { t } = useTranslation();
  const { data } = useBankCategories();
  const categories = data?.data ?? [];
  const save = useSaveToBank();
  const [categoryId, setCategoryId] = useState(NONE);
  const [error, setError] = useState<string | null>(null);

  const onSave = async () => {
    setError(null);
    try {
      await save.mutateAsync({
        slug: assignment.slug,
        categoryId: categoryId ? Number(categoryId) : null,
      });
      snackActions.success(t('HOMEWORK.BANK.SAVE.DONE'));
      handleClose();
    } catch (err) {
      setError(assignmentErrorMessage(err, t('HOMEWORK.BANK.SAVE.ERROR')));
    }
  };

  return (
    <div className="assign-homework-modal">
      <header className="assign-homework-modal__header">
        <div className="assign-homework-modal__icon">
          <Inventory2Rounded />
        </div>
        <div className="assign-homework-modal__heading">
          <h4 className="assign-homework-modal__title" id="save-to-bank-title">
            {t('HOMEWORK.BANK.SAVE.TITLE')}
          </h4>
          <p className="assign-homework-modal__subtitle" dir="auto">
            {t('HOMEWORK.BANK.SAVE.SUBTITLE', { title: assignment.title })}
          </p>
        </div>
        <IconButton
          aria-label={t('HOMEWORK.FORM.CANCEL')}
          className="assign-homework-modal__close"
          onClick={handleClose}
        >
          <Close />
        </IconButton>
      </header>

      <div className="assign-homework-modal__body">
        <TextField
          select
          size="small"
          fullWidth
          label={t('HOMEWORK.BANK.FORM.CATEGORY')}
          value={categoryId}
          onChange={(e) => setCategoryId(e.target.value)}
          helperText={
            categories.length === 0
              ? t('HOMEWORK.BANK.SAVE.NO_CATEGORIES')
              : undefined
          }
        >
          <MenuItem value={NONE}>{t('HOMEWORK.BANK.UNCATEGORISED')}</MenuItem>
          {categories.map((category) => (
            <MenuItem key={category.id} value={String(category.id)}>
              {category.name}
            </MenuItem>
          ))}
        </TextField>
        {error && <Alert severity="error">{error}</Alert>}
      </div>

      <footer className="assign-homework-modal__footer">
        <Button
          variant="outlined"
          onClick={handleClose}
          disabled={save.isPending}
        >
          {t('HOMEWORK.FORM.CANCEL')}
        </Button>
        <Button variant="contained" onClick={onSave} disabled={save.isPending}>
          {t('HOMEWORK.BANK.SAVE.BUTTON')}
        </Button>
      </footer>
    </div>
  );
};

export default SaveToBankModal;
