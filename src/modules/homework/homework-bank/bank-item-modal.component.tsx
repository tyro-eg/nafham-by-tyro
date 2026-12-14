import { ChangeEvent, FC, FormEvent, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Alert,
  Button,
  Chip,
  FormControlLabel,
  FormHelperText,
  IconButton,
  MenuItem,
  Switch,
  TextField,
} from '@mui/material';
import {
  AttachFileRounded,
  Close,
  Inventory2Rounded,
} from '@mui/icons-material';

import {
  useBankCategories,
  useCreateBankItem,
  useUpdateBankItem,
  type BankItem,
} from '../../../hooks/useHomeworkBank';
import {
  assignmentErrorMessage,
  useRubrics,
} from '../../../hooks/useAssignments';
import { useAllPackages } from '../../../hooks/usePackages';
import { snackActions } from '../../../assets/utils/toaster';
import { courseOptions } from '../homework.utils';
import { MAX_BANK_FILES, checkBankFiles } from '../homework-bank.utils';

import '../../../modals/assign-homework-modal/assign-homework-modal.styles.scss';

interface BankItemModalProps {
  /** Edit this one; leave out for new bank homework */
  item?: BankItem;
  /** The category a new one goes in (the one being looked at) */
  defaultCategoryId?: number | null;
  handleClose: () => void;
}

const NONE = '';

/**
 * New or edited bank homework: title, instructions, an optional course
 * (left empty, the tutor picks one when setting it), rubric, late setting,
 * category and files. Nobody gets it until it is assigned.
 */
const BankItemModal: FC<BankItemModalProps> = ({
  item,
  defaultCategoryId,
  handleClose,
}) => {
  const { t } = useTranslation();
  const createItem = useCreateBankItem();
  const updateItem = useUpdateBankItem();
  const { data: rubricsData } = useRubrics();
  const { data: categoriesData } = useBankCategories();
  const packages = useAllPackages();
  const courses = useMemo(
    () => courseOptions(packages.data?.data ?? []),
    [packages.data],
  );

  const [title, setTitle] = useState(item?.title ?? '');
  const [instructions, setInstructions] = useState(item?.instructions ?? '');
  const [courseId, setCourseId] = useState(
    item?.grade_subject ? String(item.grade_subject.id) : NONE,
  );
  const [rubricId, setRubricId] = useState(
    item?.rubric ? String(item.rubric.id) : NONE,
  );
  const [categoryId, setCategoryId] = useState(
    item?.category_id
      ? String(item.category_id)
      : defaultCategoryId
        ? String(defaultCategoryId)
        : NONE,
  );
  const [acceptLate, setAcceptLate] = useState(item?.accept_late ?? true);
  const [files, setFiles] = useState<File[]>([]);
  const [removed, setRemoved] = useState<number[]>([]);
  const [titleError, setTitleError] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const kept = (item?.attachments ?? []).filter(
    (file) => !removed.includes(file.id),
  );
  // A course the tutor no longer teaches still shows on the one it is on
  const courseChoices =
    item?.grade_subject && !courses.some((c) => c.id === item.grade_subject?.id)
      ? [
          ...courses,
          {
            id: item.grade_subject.id,
            name: item.grade_subject.full_course_name,
          },
        ]
      : courses;
  const rubrics = rubricsData?.data ?? [];
  const categories = categoriesData?.data ?? [];

  const addFiles = (event: ChangeEvent<HTMLInputElement>) => {
    const picked = Array.from(event.target.files ?? []);
    event.target.value = '';
    // The kept files count towards the limit too
    const check = checkBankFiles(kept.length + files.length, picked);
    if (check.kept.length) setFiles((prev) => [...prev, ...check.kept]);
    if (check.refused) {
      setError(t('HOMEWORK.BANK.FORM.FILES_LIMIT', { count: MAX_BANK_FILES }));
    }
  };

  const busy = createItem.isPending || updateItem.isPending;

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    if (!title.trim()) {
      setTitleError(true);
      return;
    }
    const payload = {
      title: title.trim(),
      instructions: instructions.trim(),
      grade_subject_id: courseId ? Number(courseId) : null,
      rubric_id: rubricId ? Number(rubricId) : null,
      category_id: categoryId ? Number(categoryId) : null,
      accept_late: acceptLate,
      attachments: files,
    };
    try {
      if (item) {
        await updateItem.mutateAsync({
          id: item.id,
          ...payload,
          remove_attachment_ids: removed,
        });
      } else {
        await createItem.mutateAsync(payload);
      }
      snackActions.success(t('HOMEWORK.BANK.FORM.SAVED'));
      handleClose();
    } catch (err) {
      setError(assignmentErrorMessage(err, t('HOMEWORK.BANK.FORM.ERROR')));
    }
  };

  return (
    <form className="assign-homework-modal" onSubmit={onSubmit} noValidate>
      <header className="assign-homework-modal__header">
        <div className="assign-homework-modal__icon">
          <Inventory2Rounded />
        </div>
        <div className="assign-homework-modal__heading">
          <h4 className="assign-homework-modal__title" id="bank-item-title">
            {item ? t('HOMEWORK.BANK.FORM.EDIT_TITLE') : t('HOMEWORK.BANK.NEW')}
          </h4>
          <p className="assign-homework-modal__subtitle">
            {t('HOMEWORK.BANK.FORM.SUBTITLE')}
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
          size="small"
          fullWidth
          label={t('HOMEWORK.FORM.TITLE_FIELD')}
          placeholder={t('HOMEWORK.FORM.TITLE_PLACEHOLDER')}
          value={title}
          onChange={(e) => {
            setTitle(e.target.value);
            setTitleError(false);
          }}
          error={titleError}
          helperText={titleError ? t('GENEREL.REQUIRED') : undefined}
          inputProps={{ maxLength: 200, dir: 'auto' }}
        />

        <TextField
          size="small"
          fullWidth
          multiline
          minRows={3}
          label={t('HOMEWORK.FORM.INSTRUCTIONS')}
          placeholder={t('HOMEWORK.FORM.INSTRUCTIONS_PLACEHOLDER')}
          value={instructions}
          onChange={(e) => setInstructions(e.target.value)}
          inputProps={{ maxLength: 5000, dir: 'auto' }}
        />

        <div className="assign-homework-modal__row">
          <TextField
            select
            size="small"
            label={t('HOMEWORK.FORM.COURSE')}
            value={courseId}
            onChange={(e) => setCourseId(e.target.value)}
            helperText={
              courseId ? undefined : t('HOMEWORK.BANK.FORM.COURSE_HINT')
            }
          >
            <MenuItem value={NONE}>{t('HOMEWORK.BANK.ANY_COURSE')}</MenuItem>
            {courseChoices.map((course) => (
              <MenuItem key={course.id} value={String(course.id)}>
                {course.name}
              </MenuItem>
            ))}
          </TextField>

          <TextField
            select
            size="small"
            label={t('HOMEWORK.BANK.FORM.CATEGORY')}
            value={categoryId}
            onChange={(e) => setCategoryId(e.target.value)}
          >
            <MenuItem value={NONE}>{t('HOMEWORK.BANK.UNCATEGORISED')}</MenuItem>
            {categories.map((category) => (
              <MenuItem key={category.id} value={String(category.id)}>
                {category.name}
              </MenuItem>
            ))}
          </TextField>
        </div>

        <TextField
          select
          size="small"
          fullWidth
          label={t('HOMEWORK.FORM.RUBRIC')}
          value={rubricId}
          onChange={(e) => setRubricId(e.target.value)}
        >
          <MenuItem value={NONE}>{t('HOMEWORK.FORM.NO_RUBRIC')}</MenuItem>
          {item?.rubric && !rubrics.some((r) => r.id === item.rubric?.id) && (
            <MenuItem value={String(item.rubric.id)}>
              {item.rubric.title}
            </MenuItem>
          )}
          {rubrics.map((rubric) => (
            <MenuItem key={rubric.id} value={String(rubric.id)}>
              {rubric.title}
              {rubric.shared && (
                <span className="assign-homework-modal__shared">
                  {t('HOMEWORK.FORM.SHARED_RUBRIC')}
                </span>
              )}
            </MenuItem>
          ))}
        </TextField>

        <div className="assign-homework-modal__toggle">
          <FormControlLabel
            control={
              <Switch
                checked={acceptLate}
                onChange={(e) => setAcceptLate(e.target.checked)}
              />
            }
            label={t('HOMEWORK.FORM.ACCEPT_LATE')}
          />
          <FormHelperText>
            {acceptLate
              ? t('HOMEWORK.FORM.ACCEPT_LATE_ON')
              : t('HOMEWORK.FORM.ACCEPT_LATE_OFF')}
          </FormHelperText>
        </div>

        <div className="assign-homework-modal__files">
          <span className="assign-homework-modal__label">
            {t('HOMEWORK.FORM.ATTACHMENTS')}
          </span>
          <input
            ref={fileInputRef}
            type="file"
            multiple
            hidden
            onChange={addFiles}
          />
          <div className="assign-homework-modal__file-list">
            {kept.map((file) => (
              <Chip
                key={`kept-${file.id}`}
                label={file.filename}
                size="small"
                variant="outlined"
                onDelete={() => setRemoved((prev) => [...prev, file.id])}
                deleteIcon={
                  <Close aria-label={t('HOMEWORK.FORM.REMOVE_FILE')} />
                }
              />
            ))}
            {files.map((file, index) => (
              <Chip
                key={`${file.name}-${index}`}
                label={file.name}
                size="small"
                onDelete={() =>
                  setFiles((prev) => prev.filter((_, i) => i !== index))
                }
                deleteIcon={
                  <Close aria-label={t('HOMEWORK.FORM.REMOVE_FILE')} />
                }
              />
            ))}
            <Button
              size="small"
              variant="outlined"
              startIcon={<AttachFileRounded />}
              onClick={() => fileInputRef.current?.click()}
              disabled={kept.length + files.length >= MAX_BANK_FILES}
            >
              {t('HOMEWORK.FORM.ADD_FILES')}
            </Button>
          </div>
        </div>

        {error && <Alert severity="error">{error}</Alert>}
      </div>

      <footer className="assign-homework-modal__footer">
        <Button variant="outlined" onClick={handleClose} disabled={busy}>
          {t('HOMEWORK.FORM.CANCEL')}
        </Button>
        <Button type="submit" variant="contained" disabled={busy}>
          {t('HOMEWORK.BANK.FORM.SAVE')}
        </Button>
      </footer>
    </form>
  );
};

export default BankItemModal;
