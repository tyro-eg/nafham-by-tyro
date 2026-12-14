import { FC, FormEvent, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, Button, IconButton, TextField } from '@mui/material';
import {
  CategoryRounded,
  Close,
  DeleteOutlineRounded,
  EditRounded,
} from '@mui/icons-material';

import {
  useBankCategories,
  useCreateBankCategory,
  useDeleteBankCategory,
  useRenameBankCategory,
  type BankCategory,
} from '../../../hooks/useHomeworkBank';
import { assignmentErrorMessage } from '../../../hooks/useAssignments';
import { MAX_CATEGORY_NAME, categoryNameProblem } from '../homework-bank.utils';

import '../../../modals/assign-homework-modal/assign-homework-modal.styles.scss';
import './homework-bank.styles.scss';

interface BankCategoriesModalProps {
  handleClose: () => void;
}

/**
 * The tutor's bank categories: add, rename and delete. Deleting one keeps
 * its homework in the bank, uncategorised.
 */
const BankCategoriesModal: FC<BankCategoriesModalProps> = ({ handleClose }) => {
  const { t } = useTranslation();
  const { data } = useBankCategories();
  const categories = data?.data ?? [];
  const create = useCreateBankCategory();
  const rename = useRenameBankCategory();
  const destroy = useDeleteBankCategory();

  const [name, setName] = useState('');
  const [nameProblem, setNameProblem] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editName, setEditName] = useState('');
  const [editProblem, setEditProblem] = useState<string | null>(null);
  const [confirmId, setConfirmId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const add = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    const problem = categoryNameProblem(name, categories);
    setNameProblem(problem);
    if (problem) return;
    try {
      await create.mutateAsync(name.trim());
      setName('');
    } catch (err) {
      setError(
        assignmentErrorMessage(err, t('HOMEWORK.BANK.CATEGORIES.ERROR')),
      );
    }
  };

  const startEdit = (category: BankCategory) => {
    setEditingId(category.id);
    setEditName(category.name);
    setEditProblem(null);
    setConfirmId(null);
  };

  const saveEdit = async (id: number) => {
    setError(null);
    const problem = categoryNameProblem(editName, categories, id);
    setEditProblem(problem);
    if (problem) return;
    try {
      await rename.mutateAsync({ id, name: editName.trim() });
      setEditingId(null);
    } catch (err) {
      setError(
        assignmentErrorMessage(err, t('HOMEWORK.BANK.CATEGORIES.ERROR')),
      );
    }
  };

  const remove = async (id: number) => {
    setError(null);
    try {
      await destroy.mutateAsync(id);
    } catch (err) {
      setError(
        assignmentErrorMessage(err, t('HOMEWORK.BANK.CATEGORIES.ERROR')),
      );
    } finally {
      setConfirmId(null);
    }
  };

  return (
    <div className="assign-homework-modal">
      <header className="assign-homework-modal__header">
        <div className="assign-homework-modal__icon">
          <CategoryRounded />
        </div>
        <div className="assign-homework-modal__heading">
          <h4
            className="assign-homework-modal__title"
            id="bank-categories-title"
          >
            {t('HOMEWORK.BANK.CATEGORIES.TITLE')}
          </h4>
          <p className="assign-homework-modal__subtitle">
            {t('HOMEWORK.BANK.CATEGORIES.SUBTITLE')}
          </p>
        </div>
        <IconButton
          aria-label={t('HOMEWORK.BANK.CATEGORIES.CLOSE')}
          className="assign-homework-modal__close"
          onClick={handleClose}
        >
          <Close />
        </IconButton>
      </header>

      <div className="assign-homework-modal__body">
        <form className="hwb-categories__add" onSubmit={add} noValidate>
          <TextField
            size="small"
            fullWidth
            label={t('HOMEWORK.BANK.CATEGORIES.NEW')}
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              setNameProblem(null);
            }}
            error={!!nameProblem}
            helperText={
              nameProblem
                ? t(`HOMEWORK.BANK.CATEGORIES.${nameProblem}`, {
                    count: MAX_CATEGORY_NAME,
                  })
                : undefined
            }
            inputProps={{ maxLength: MAX_CATEGORY_NAME, dir: 'auto' }}
          />
          <Button type="submit" variant="contained" disabled={create.isPending}>
            {t('HOMEWORK.BANK.CATEGORIES.ADD')}
          </Button>
        </form>

        {categories.length === 0 ? (
          <p className="hw-muted">{t('HOMEWORK.BANK.CATEGORIES.EMPTY')}</p>
        ) : (
          <ul className="hwb-categories">
            {categories.map((category) => (
              <li key={category.id} className="hwb-categories__row">
                {editingId === category.id ? (
                  <div className="hwb-categories__edit">
                    <TextField
                      size="small"
                      fullWidth
                      autoFocus
                      value={editName}
                      onChange={(e) => {
                        setEditName(e.target.value);
                        setEditProblem(null);
                      }}
                      error={!!editProblem}
                      helperText={
                        editProblem
                          ? t(`HOMEWORK.BANK.CATEGORIES.${editProblem}`, {
                              count: MAX_CATEGORY_NAME,
                            })
                          : undefined
                      }
                      inputProps={{
                        maxLength: MAX_CATEGORY_NAME,
                        dir: 'auto',
                        'aria-label': t('HOMEWORK.BANK.CATEGORIES.RENAME'),
                      }}
                    />
                    <Button
                      size="small"
                      variant="contained"
                      disabled={rename.isPending}
                      onClick={() => saveEdit(category.id)}
                    >
                      {t('HOMEWORK.BANK.CATEGORIES.SAVE')}
                    </Button>
                    <Button size="small" onClick={() => setEditingId(null)}>
                      {t('HOMEWORK.FORM.CANCEL')}
                    </Button>
                  </div>
                ) : confirmId === category.id ? (
                  <div className="hw-confirm hw-confirm--danger hwb-card__confirm">
                    <strong>
                      {t('HOMEWORK.BANK.CATEGORIES.DELETE_CONFIRM', {
                        name: category.name,
                      })}
                    </strong>
                    <p>
                      {t('HOMEWORK.BANK.CATEGORIES.DELETE_HINT', {
                        count: category.items_count ?? 0,
                      })}
                    </p>
                    <div className="hw-confirm__actions">
                      <Button size="small" onClick={() => setConfirmId(null)}>
                        {t('HOMEWORK.FORM.CANCEL')}
                      </Button>
                      <Button
                        size="small"
                        color="error"
                        variant="contained"
                        disabled={destroy.isPending}
                        onClick={() => remove(category.id)}
                      >
                        {t('HOMEWORK.BANK.DELETE')}
                      </Button>
                    </div>
                  </div>
                ) : (
                  <>
                    <span className="hwb-categories__name" dir="auto">
                      {category.name}
                      <small>
                        {t('HOMEWORK.BANK.CATEGORIES.COUNT', {
                          count: category.items_count ?? 0,
                        })}
                      </small>
                    </span>
                    <IconButton
                      size="small"
                      aria-label={t('HOMEWORK.BANK.CATEGORIES.RENAME')}
                      onClick={() => startEdit(category)}
                    >
                      <EditRounded fontSize="small" />
                    </IconButton>
                    <IconButton
                      size="small"
                      aria-label={t('HOMEWORK.BANK.DELETE')}
                      onClick={() => {
                        setConfirmId(category.id);
                        setEditingId(null);
                      }}
                    >
                      <DeleteOutlineRounded fontSize="small" />
                    </IconButton>
                  </>
                )}
              </li>
            ))}
          </ul>
        )}

        {error && <Alert severity="error">{error}</Alert>}
      </div>

      <footer className="assign-homework-modal__footer">
        <Button variant="outlined" onClick={handleClose}>
          {t('HOMEWORK.BANK.CATEGORIES.DONE')}
        </Button>
      </footer>
    </div>
  );
};

export default BankCategoriesModal;
