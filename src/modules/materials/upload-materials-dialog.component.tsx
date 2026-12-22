import { ChangeEvent, FC, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Alert,
  Button,
  Chip,
  DialogActions,
  DialogContent,
  DialogTitle,
  MenuItem,
  TextField,
} from '@mui/material';
import { AttachFileRounded, Close } from '@mui/icons-material';

import {
  ACCEPTED_FILES,
  MAX_FILES,
  tooBig,
  useUploadMaterials,
  type ChildHeaders,
  type MaterialContact,
} from '../../hooks/useMaterials';
import { assignmentErrorMessage } from '../../hooks/useAssignments';
import { formatFileSize } from '../homework/homework.utils';
import { snackActions } from '../../assets/utils/toaster';

interface UploadMaterialsDialogProps {
  asTutor: boolean;
  contacts: MaterialContact[];
  /** The person the page is filtered on, picked to start with */
  initialPersonId?: number | null;
  /** The course picked to start with (a course card on My Courses) */
  initialCourseId?: number | null;
  /** A parent uploading from a child's course card names that child */
  headers?: ChildHeaders;
  handleClose: () => void;
}

const NONE = '';

/**
 * Share files with a student (tutor) or a teacher (student or parent):
 * whom, optionally which course, a short note, and up to MAX_FILES files.
 */
const UploadMaterialsDialog: FC<UploadMaterialsDialogProps> = ({
  asTutor,
  contacts,
  initialPersonId,
  initialCourseId,
  headers,
  handleClose,
}) => {
  const { t } = useTranslation();
  const upload = useUploadMaterials();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const firstPerson =
    initialPersonId && contacts.some((c) => c.id === initialPersonId)
      ? String(initialPersonId)
      : contacts.length === 1
        ? String(contacts[0].id)
        : NONE;
  const [personId, setPersonId] = useState(firstPerson);
  const [courseId, setCourseId] = useState(() =>
    initialCourseId &&
    contacts
      .find((c) => String(c.id) === firstPerson)
      ?.courses.some((course) => course.id === initialCourseId)
      ? String(initialCourseId)
      : NONE,
  );
  const [note, setNote] = useState('');
  const [files, setFiles] = useState<File[]>([]);
  const [error, setError] = useState<string | null>(null);

  const courses = useMemo(
    () => contacts.find((c) => String(c.id) === personId)?.courses ?? [],
    [contacts, personId],
  );

  const addFiles = (event: ChangeEvent<HTMLInputElement>) => {
    const picked = Array.from(event.target.files ?? []);
    if (picked.length) setFiles((prev) => [...prev, ...picked]);
    event.target.value = '';
  };

  const big = files.filter(tooBig);
  const tooMany = files.length > MAX_FILES;
  const ready =
    personId !== NONE && files.length > 0 && !big.length && !tooMany;

  const submit = async () => {
    setError(null);
    try {
      await upload.mutateAsync({
        personId: Number(personId),
        asTutor,
        gradeSubjectId: courseId ? Number(courseId) : null,
        note: note.trim(),
        files,
        headers,
      });
      snackActions.success(t('MATERIALS.UPLOAD.DONE', { count: files.length }));
      handleClose();
    } catch (err) {
      setError(assignmentErrorMessage(err, t('MATERIALS.UPLOAD.FAILED')));
    }
  };

  return (
    <>
      <DialogTitle id="upload-materials-title">
        {t('MATERIALS.UPLOAD.TITLE')}
      </DialogTitle>
      <DialogContent className="materials-upload">
        <TextField
          select
          fullWidth
          margin="dense"
          label={asTutor ? t('MATERIALS.STUDENT') : t('MATERIALS.TEACHER')}
          value={personId}
          onChange={(e) => {
            setPersonId(e.target.value);
            setCourseId(NONE);
          }}
        >
          {contacts.map((contact) => (
            <MenuItem key={contact.id} value={String(contact.id)}>
              {contact.name}
            </MenuItem>
          ))}
        </TextField>

        {courses.length > 0 && (
          <TextField
            select
            fullWidth
            margin="dense"
            label={t('MATERIALS.UPLOAD.COURSE')}
            value={courseId}
            onChange={(e) => setCourseId(e.target.value)}
          >
            <MenuItem value={NONE}>{t('MATERIALS.UPLOAD.ANY_COURSE')}</MenuItem>
            {courses.map((course) => (
              <MenuItem key={course.id} value={String(course.id)}>
                {course.full_course_name}
              </MenuItem>
            ))}
          </TextField>
        )}

        <TextField
          fullWidth
          multiline
          minRows={2}
          margin="dense"
          label={t('MATERIALS.UPLOAD.NOTE')}
          placeholder={t('MATERIALS.UPLOAD.NOTE_HINT')}
          value={note}
          inputProps={{ maxLength: 2000 }}
          onChange={(e) => setNote(e.target.value)}
        />

        <div className="materials-upload__files">
          <input
            ref={fileInputRef}
            type="file"
            multiple
            hidden
            accept={ACCEPTED_FILES}
            onChange={addFiles}
            data-testid="materials-file-input"
          />
          {files.map((file, index) => (
            <Chip
              key={`${file.name}-${index}`}
              label={`${file.name} · ${formatFileSize(file.size)}`}
              color={tooBig(file) ? 'error' : 'default'}
              size="small"
              onDelete={() =>
                setFiles((prev) => prev.filter((_, i) => i !== index))
              }
              deleteIcon={<Close aria-label={t('MATERIALS.UPLOAD.REMOVE')} />}
            />
          ))}
          <Button
            size="small"
            variant="outlined"
            startIcon={<AttachFileRounded />}
            onClick={() => fileInputRef.current?.click()}
          >
            {t('MATERIALS.UPLOAD.ADD_FILES')}
          </Button>
        </div>
        <p className="materials-upload__hint">{t('MATERIALS.UPLOAD.LIMITS')}</p>

        {big.length > 0 && (
          <Alert severity="warning">
            {t('MATERIALS.UPLOAD.TOO_BIG', {
              names: big.map((file) => file.name).join(', '),
            })}
          </Alert>
        )}
        {tooMany && (
          <Alert severity="warning">
            {t('MATERIALS.UPLOAD.TOO_MANY', { count: MAX_FILES })}
          </Alert>
        )}
        {error && <Alert severity="error">{error}</Alert>}
      </DialogContent>
      <DialogActions>
        <Button onClick={handleClose} disabled={upload.isPending}>
          {t('MATERIALS.UPLOAD.CANCEL')}
        </Button>
        <Button
          variant="contained"
          onClick={submit}
          disabled={!ready || upload.isPending}
        >
          {upload.isPending
            ? t('MATERIALS.UPLOAD.SENDING')
            : t('MATERIALS.UPLOAD.SEND')}
        </Button>
      </DialogActions>
    </>
  );
};

export default UploadMaterialsDialog;
