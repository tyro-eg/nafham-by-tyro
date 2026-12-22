import { FC, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, Dialog, IconButton, Tooltip } from '@mui/material';
import {
  DeleteOutlineRounded,
  OpenInNewRounded,
  UploadFileRounded,
} from '@mui/icons-material';

import { useDeleteMaterial, type Material } from '../../../hooks/useMaterials';
import { assignmentErrorMessage } from '../../../hooks/useAssignments';
import { snackActions } from '../../../assets/utils/toaster';
import UploadMaterialsDialog from '../../materials/upload-materials-dialog.component';
import MaterialKindIcon from '../../materials/material-kind-icon.component';
import { fileKind, formatDay } from '../../materials/materials.utils';
import { formatFileSize } from '../../homework/homework.utils';
import { LoadingList } from './loading-list.component';
import type { CourseFiles } from './useCourseFiles';

interface CourseMaterialsPanelProps {
  files: CourseFiles;
  isTutor: boolean;
}

/**
 * The course's shared files: open, upload (to this person and course),
 * and delete one's own after a confirm in place
 */
const CourseMaterialsPanel: FC<CourseMaterialsPanelProps> = ({
  files,
  isTutor,
}) => {
  const { t, i18n } = useTranslation();
  const [uploadOpen, setUploadOpen] = useState(false);
  const [toDelete, setToDelete] = useState<number | null>(null);
  const { materialsQuery, materials, headers, personName } = files;
  const deleteMaterial = useDeleteMaterial(headers);

  const fromWords = (material: Material) => {
    if (material.can_delete) return t('MATERIALS.CARD.FROM_YOU');
    return material.uploaded_as === 'parent'
      ? t('MATERIALS.CARD.FROM_PARENT', { name: material.uploaded_by.name })
      : t('MATERIALS.CARD.FROM', { name: material.uploaded_by.name });
  };

  const confirmDelete = async (material: Material) => {
    try {
      await deleteMaterial.mutateAsync(material.id);
      snackActions.success(t('MATERIALS.DELETE.DONE'));
      setToDelete(null);
    } catch (err) {
      snackActions.error(
        assignmentErrorMessage(err, t('MATERIALS.DELETE.FAILED')),
      );
    }
  };

  const renderMaterial = (material: Material) => {
    const kind = fileKind(material);
    const confirming = toDelete === material.id;

    return (
      <li key={material.id} className="cf-item">
        <span className={`cf-item__icon cf-item__icon--${kind}`}>
          <MaterialKindIcon kind={kind} />
        </span>
        <div className="cf-item__body">
          <a
            className="cf-item__title"
            href={material.file?.url}
            target="_blank"
            rel="noopener noreferrer"
            dir="auto"
          >
            {material.title}
            <OpenInNewRounded aria-hidden="true" />
          </a>
          <p className="cf-item__meta">
            <span>{fromWords(material)}</span>
            <span>{formatDay(material.created_at, i18n.language)}</span>
            {material.file && (
              <span>{formatFileSize(material.file.byte_size)}</span>
            )}
          </p>
          {material.note && (
            <p className="cf-item__note" dir="auto">
              {material.note}
            </p>
          )}
          {confirming && (
            <div className="cf-item__confirm" role="alert">
              <span>
                {t('MATERIALS.DELETE.TEXT', { name: material.title })}
              </span>
              <span className="cf-item__confirm-actions">
                <Button
                  size="small"
                  onClick={() => setToDelete(null)}
                  disabled={deleteMaterial.isPending}
                >
                  {t('MATERIALS.DELETE.KEEP')}
                </Button>
                <Button
                  size="small"
                  color="error"
                  variant="contained"
                  onClick={() => confirmDelete(material)}
                  disabled={deleteMaterial.isPending}
                >
                  {t('MATERIALS.DELETE.CONFIRM')}
                </Button>
              </span>
            </div>
          )}
        </div>
        {material.can_delete && !confirming && (
          <Tooltip title={t('MATERIALS.DELETE.ACTION')}>
            <IconButton
              size="small"
              className="cf-item__delete"
              aria-label={t('MATERIALS.DELETE.ACTION_NAMED', {
                name: material.title,
              })}
              onClick={() => setToDelete(material.id)}
            >
              <DeleteOutlineRounded fontSize="small" />
            </IconButton>
          </Tooltip>
        )}
      </li>
    );
  };

  return (
    <div className="cf-panel">
      <div className="cf-panel__bar">
        <p className="cf-panel__hint">
          {isTutor
            ? t('MYPACKAGES.FILES.MATERIALS_HINT_TUTOR', { name: personName })
            : t('MYPACKAGES.FILES.MATERIALS_HINT_FAMILY', {
                name: personName,
              })}
        </p>
        <Button
          variant="contained"
          startIcon={<UploadFileRounded />}
          onClick={() => setUploadOpen(true)}
        >
          {t('MATERIALS.UPLOAD.ACTION')}
        </Button>
      </div>
      {materialsQuery.isLoading && <LoadingList />}
      {materialsQuery.isError && (
        <p className="cf-empty">{t('MATERIALS.LOAD_FAILED')}</p>
      )}
      {materialsQuery.isSuccess && materials.length === 0 && (
        <p className="cf-empty">{t('MYPACKAGES.FILES.NO_MATERIALS')}</p>
      )}
      {materials.length > 0 && (
        <ul className="cf-list">{materials.map(renderMaterial)}</ul>
      )}
      {materialsQuery.hasNextPage && (
        <Button
          className="cf-more"
          onClick={() => materialsQuery.fetchNextPage()}
          disabled={materialsQuery.isFetchingNextPage}
        >
          {t('MYPACKAGES.FILES.SHOW_MORE')}
        </Button>
      )}

      {uploadOpen && (
        <Dialog
          maxWidth="sm"
          fullWidth
          open
          onClose={() => setUploadOpen(false)}
          aria-labelledby="upload-materials-title"
        >
          <UploadMaterialsDialog
            asTutor={isTutor}
            contacts={files.contacts}
            initialPersonId={files.person.id}
            initialCourseId={files.courseId}
            headers={headers}
            handleClose={() => setUploadOpen(false)}
          />
        </Dialog>
      )}
    </div>
  );
};

export default CourseMaterialsPanel;
