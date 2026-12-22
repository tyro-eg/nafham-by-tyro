import { ChangeEvent, FC, FormEvent, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, Button, Chip, TextField } from '@mui/material';
import {
  AttachFileRounded,
  Close,
  PhotoCameraRounded,
  SendRounded,
} from '@mui/icons-material';

import {
  assignmentErrorMessage,
  isOverdue,
  useSubmitAssignment,
  type Assignment,
} from '../../../hooks/useAssignments';
import { snackActions } from '../../../assets/utils/toaster';
import { useAppSelector } from '../../../redux/store';
import { selectCurrentUser } from '../../../redux/user/user.selectors';
import {
  MAX_ANSWER_FILES,
  answerDraftKey,
  checkAnswerFiles,
  draftToKeep,
  isSentBack,
  readAnswerDraft,
  saveAnswerDraft,
} from '../homework.utils';
import SubmissionView from './submission-view.component';

interface StudentSubmissionProps {
  assignment: Assignment;
  /** Handed in by a parent, for their child without a login */
  byParent?: boolean;
}

/**
 * The student's answer: the current submission (if any) above a form with
 * a multiline text answer and a file picker. Submitting again replaces
 * the previous submission while the assignment is not yet reviewed.
 */
const StudentSubmission: FC<StudentSubmissionProps> = ({
  assignment,
  byParent = false,
}) => {
  const { t } = useTranslation();
  const submit = useSubmitAssignment();
  const existing = assignment.submission;
  const title = t(
    byParent ? 'HOMEWORK.SUBMISSION.TITLE_TUTOR' : 'HOMEWORK.SUBMISSION.TITLE',
  );

  const currentUser = useAppSelector(selectCurrentUser);
  // An unsent answer stays on this device, so leaving the page or a
  // refresh does not lose it; sending clears it
  const draftKey = answerDraftKey(assignment.slug, currentUser?.id ?? 'me');
  const [draftRestored, setDraftRestored] = useState(() =>
    Boolean(readAnswerDraft(draftKey)),
  );
  const [body, setBody] = useState(
    () => readAnswerDraft(draftKey) || existing?.body || '',
  );
  const [files, setFiles] = useState<File[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [fileNote, setFileNote] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  // Opens the camera on phones, for a photo of handwritten work
  const cameraInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    // Only what differs from the answer already handed in is a draft
    saveAnswerDraft(draftKey, draftToKeep(body, existing?.body));
  }, [draftKey, body, existing?.body]);

  const addFiles = (event: ChangeEvent<HTMLInputElement>) => {
    const picked = Array.from(event.target.files ?? []);
    event.target.value = '';
    if (!picked.length) return;
    const { kept, tooBig, empty, overLimit } = checkAnswerFiles(files, picked);
    if (kept.length) setFiles((prev) => [...prev, ...kept]);
    const notes = [
      tooBig.length &&
        t('HOMEWORK.SUBMISSION.FILE_TOO_BIG', { names: tooBig.join(', ') }),
      empty.length &&
        t('HOMEWORK.SUBMISSION.FILE_EMPTY', { names: empty.join(', ') }),
      overLimit &&
        t('HOMEWORK.SUBMISSION.FILE_LIMIT', { count: MAX_ANSWER_FILES }),
    ].filter(Boolean);
    setFileNote(notes.length ? notes.join(' ') : null);
  };

  const removeFile = (index: number) =>
    setFiles((prev) => prev.filter((_, i) => i !== index));

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);

    if (!body.trim() && files.length === 0) {
      setError(t('HOMEWORK.SUBMISSION.EMPTY'));
      return;
    }

    try {
      await submit.mutateAsync({
        slug: assignment.slug,
        childId: byParent ? assignment.student.id : undefined,
        body: body.trim(),
        files,
      });
      setFiles([]);
      setFileNote(null);
      setDraftRestored(false);
      saveAnswerDraft(draftKey, '');
      snackActions.success(t('HOMEWORK.SUBMISSION.SUCCESS'));
    } catch (err) {
      setError(assignmentErrorMessage(err, t('HOMEWORK.SUBMISSION.ERROR')));
    }
  };

  // Past due with nothing handed in, and the tutor takes no late answers
  if (assignment.closed) {
    return (
      <section className="hw-section">
        <h2 className="hw-section__title">{title}</h2>
        <Alert severity="info">
          <strong>{t('HOMEWORK.SUBMISSION.CLOSED')}</strong>
          <p className="hw-muted">{t('HOMEWORK.SUBMISSION.CLOSED_HINT')}</p>
        </Alert>
      </section>
    );
  }

  return (
    <section className="hw-section">
      <h2 className="hw-section__title">{title}</h2>
      {byParent && (
        <p className="hw-muted">
          {t('FAMILY.HOMEWORK_FOR_CHILD', {
            name: assignment.student.first_name,
          })}
        </p>
      )}

      {existing && (
        <SubmissionView
          submission={existing}
          footnote={t('HOMEWORK.SUBMISSION.REPLACE_HINT')}
          notes={{ slug: assignment.slug, canWrite: false }}
        />
      )}

      <form className="hw-form" onSubmit={onSubmit} noValidate>
        {/* A first answer after the due date is marked late; a redo is not */}
        {!existing && isOverdue(assignment) && (
          <Alert severity="warning">{t('HOMEWORK.SUBMISSION.LATE_HINT')}</Alert>
        )}
        {draftRestored && (
          <Alert severity="info">
            {t('HOMEWORK.SUBMISSION.DRAFT_RESTORED')}
          </Alert>
        )}
        <TextField
          multiline
          minRows={4}
          fullWidth
          label={t('HOMEWORK.SUBMISSION.BODY')}
          placeholder={t('HOMEWORK.SUBMISSION.BODY_PLACEHOLDER')}
          value={body}
          onChange={(e) => setBody(e.target.value)}
          inputProps={{ maxLength: 10000, dir: 'auto' }}
        />

        <div className="hw-form__files">
          <input
            ref={fileInputRef}
            type="file"
            multiple
            hidden
            onChange={addFiles}
          />
          <input
            ref={cameraInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            hidden
            onChange={addFiles}
          />
          {files.map((file, index) => (
            <Chip
              key={`${file.name}-${index}`}
              label={file.name}
              size="small"
              onDelete={() => removeFile(index)}
              deleteIcon={<Close aria-label={t('HOMEWORK.FORM.REMOVE_FILE')} />}
            />
          ))}
          <Button
            size="small"
            variant="outlined"
            startIcon={<AttachFileRounded />}
            onClick={() => fileInputRef.current?.click()}
          >
            {t('HOMEWORK.SUBMISSION.FILES')}
          </Button>
          <Button
            size="small"
            variant="outlined"
            startIcon={<PhotoCameraRounded />}
            onClick={() => cameraInputRef.current?.click()}
          >
            {t('HOMEWORK.SUBMISSION.TAKE_PHOTO')}
          </Button>
        </div>

        <p className="hw-muted hw-form__hint">
          {t('HOMEWORK.SUBMISSION.FILES_HINT', { count: MAX_ANSWER_FILES })}
        </p>
        {fileNote && <Alert severity="warning">{fileNote}</Alert>}
        {error && <Alert severity="error">{error}</Alert>}

        <div className="hw-form__actions">
          <Button
            type="submit"
            variant="contained"
            startIcon={<SendRounded />}
            disabled={submit.isPending}
          >
            {isSentBack(assignment)
              ? t('HOMEWORK.SUBMISSION.HAND_IN_AGAIN')
              : existing
                ? t('HOMEWORK.SUBMISSION.UPDATE')
                : t('HOMEWORK.SUBMISSION.SUBMIT')}
          </Button>
        </div>
      </form>
    </section>
  );
};

export default StudentSubmission;
