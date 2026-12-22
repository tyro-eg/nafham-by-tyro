import { FC, Suspense, lazy, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@mui/material';
import {
  DrawRounded,
  InsertDriveFileRounded,
  OpenInNewRounded,
  VisibilityRounded,
} from '@mui/icons-material';

import type { AttachmentFile } from '../../../hooks/useAssignments';
import { formatFileSize } from '../homework.utils';
import { noteFileKind } from '../file-notes/file-notes.utils';

// The notes screen (and pdf.js with it) loads only when it is opened
const FileNotesDialog = lazy(
  () => import('../file-notes/file-notes-dialog.component'),
);

interface AttachmentListProps {
  files: AttachmentFile[];
  /**
   * Answer files: the tutor writes notes on images and PDFs; the student
   * and parents see the files the tutor wrote on
   */
  notes?: { slug: string; canWrite: boolean };
}

/**
 * Files attached to an assignment or a submission, each opening in a new
 * tab. Renders nothing for an empty list.
 */
const AttachmentList: FC<AttachmentListProps> = ({ files, notes }) => {
  const { t } = useTranslation();
  const [open, setOpen] = useState<AttachmentFile | null>(null);
  if (!files.length) return null;

  const takesNotes = (file: AttachmentFile) =>
    file.can_note ?? noteFileKind(file) !== null;
  const showHint = !!notes?.canWrite && files.some((f) => !takesNotes(f));

  return (
    <>
      <ul className="hw-files">
        {files.map((file) => (
          <li key={file.id} className="hw-files__item">
            <a
              href={file.url}
              target="_blank"
              rel="noopener noreferrer"
              className="hw-files__link"
              aria-label={t('HOMEWORK.DETAIL.OPEN_FILE', {
                name: file.filename,
              })}
            >
              <InsertDriveFileRounded aria-hidden="true" />
              <span className="hw-files__name" dir="auto">
                {file.filename}
              </span>
              <span className="hw-files__size">
                {formatFileSize(file.byte_size)}
              </span>
              <OpenInNewRounded aria-hidden="true" className="hw-files__open" />
            </a>
            {notes &&
              takesNotes(file) &&
              (notes.canWrite || file.has_notes) && (
                <div className="hw-files__notes">
                  {notes.canWrite ? (
                    <Button
                      size="small"
                      startIcon={<DrawRounded />}
                      onClick={() => setOpen(file)}
                    >
                      {file.has_notes
                        ? t('HOMEWORK.NOTES.EDIT')
                        : t('HOMEWORK.NOTES.ADD')}
                    </Button>
                  ) : (
                    <Button
                      size="small"
                      startIcon={<VisibilityRounded />}
                      onClick={() => setOpen(file)}
                    >
                      {t('HOMEWORK.NOTES.VIEW')}
                    </Button>
                  )}
                  {notes.canWrite && file.has_notes && (
                    <span className="hw-files__notes-flag">
                      {t('HOMEWORK.NOTES.HAS_NOTES')}
                    </span>
                  )}
                </div>
              )}
          </li>
        ))}
      </ul>
      {showHint && (
        <p className="hw-muted">{t('HOMEWORK.NOTES.ONLY_IMAGES_PDFS')}</p>
      )}
      {notes && open && (
        <Suspense fallback={null}>
          <FileNotesDialog
            slug={notes.slug}
            file={open}
            readOnly={!notes.canWrite}
            onClose={() => setOpen(null)}
          />
        </Suspense>
      )}
    </>
  );
};

export default AttachmentList;
