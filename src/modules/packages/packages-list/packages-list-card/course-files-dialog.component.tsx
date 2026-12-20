import { FC, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  Button,
  Dialog,
  DialogContent,
  DialogTitle,
  IconButton,
  Skeleton,
  Tab,
  Tabs,
  Tooltip,
} from '@mui/material';
import {
  AddTaskRounded,
  Close,
  DeleteOutlineRounded,
  DescriptionRounded,
  ImageRounded,
  OpenInNewRounded,
  PictureAsPdfRounded,
  SlideshowRounded,
  TableChartRounded,
  UploadFileRounded,
} from '@mui/icons-material';

import {
  useDeleteMaterial,
  useMaterials,
  type Material,
  type MaterialContact,
} from '../../../../hooks/useMaterials';
import {
  assignmentErrorMessage,
  useAssignments,
} from '../../../../hooks/useAssignments';
import { childHeaders } from '../../../../hooks/useFreezes';
import { useAppSelector } from '../../../../redux/store';
import { selectCurrentUser } from '../../../../redux/user/user.selectors';
import { snackActions } from '../../../../assets/utils/toaster';
import type { Package } from '../../../../assets/types';
import UploadMaterialsDialog from '../../../materials/upload-materials-dialog.component';
import {
  fileKind,
  formatDay,
  ofCourse,
} from '../../../materials/materials.utils';
import { formatFileSize, statusChip } from '../../../homework/homework.utils';
import AssignHomeworkModal from '../../../../modals/assign-homework-modal/assign-homework-modal.component';

import './course-files-dialog.styles.scss';

export type CourseFilesTab = 'materials' | 'homework';

const KIND_ICONS = {
  pdf: PictureAsPdfRounded,
  image: ImageRounded,
  slides: SlideshowRounded,
  sheet: TableChartRounded,
  doc: DescriptionRounded,
};

/** Enough for one course; the Homework page has them all */
const HOMEWORK_PAGE_SIZE = 50;

interface CourseFilesDialogProps {
  packageData: Package;
  isTutor: boolean;
  initialTab: CourseFilesTab;
  onClose: () => void;
}

/**
 * One course's shared files and homework, from its card on My Courses.
 * Both sides upload files here (Materials, the same files as the
 * Materials page); homework opens on its own page, and a tutor sets new
 * homework for this student and course.
 */
const CourseFilesDialog: FC<CourseFilesDialogProps> = ({
  packageData,
  isTutor,
  initialTab,
  onClose,
}) => {
  const { t, i18n } = useTranslation();
  const currentUser = useAppSelector(selectCurrentUser);
  const [tab, setTab] = useState<CourseFilesTab>(initialTab);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [assignOpen, setAssignOpen] = useState(false);
  const [toDelete, setToDelete] = useState<number | null>(null);

  const { tutor, student, grade_subject: course } = packageData;
  const courseId = course?.id;
  // A parent sees and uploads as the child this course is for
  const headers = childHeaders(currentUser?.type, student?.id);
  const person = isTutor ? student : tutor;
  const personName =
    `${person?.first_name ?? ''} ${person?.last_name ?? ''}`.trim();
  const courseName = course?.full_course_name?.trim() ?? '';

  const materialsQuery = useMaterials(
    { tutor_id: tutor.id, student_id: student.id },
    true,
    headers,
  );
  const deleteMaterial = useDeleteMaterial(headers);
  const materials = useMemo(
    () =>
      (materialsQuery.data?.data ?? []).filter((m) => ofCourse(m, courseId)),
    [materialsQuery.data, courseId],
  );

  const homeworkQuery = useAssignments(
    { student_id: student.id, grade_subject_id: courseId },
    { pageSize: HOMEWORK_PAGE_SIZE, headers },
  );
  const homework = homeworkQuery.assignments;

  // The upload form picks a person and a course: here both are this card's
  const contacts: MaterialContact[] = [
    {
      id: person.id,
      name: personName,
      avatar: null,
      courses: courseId ? [{ id: courseId, full_course_name: courseName }] : [],
    },
  ];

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
    const Icon = KIND_ICONS[kind];
    const confirming = toDelete === material.id;

    return (
      <li key={material.id} className="cf-item">
        <span className={`cf-item__icon cf-item__icon--${kind}`}>
          <Icon aria-hidden="true" />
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

  const viewer = isTutor ? 'tutor' : 'student';
  const now = new Date();

  const loadingList = (
    <div className="cf-list">
      {[0, 1].map((i) => (
        <Skeleton key={i} variant="rounded" height={64} />
      ))}
    </div>
  );

  const materialsPanel = (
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
      {materialsQuery.isLoading && loadingList}
      {materialsQuery.isError && (
        <p className="cf-empty">{t('MATERIALS.LOAD_FAILED')}</p>
      )}
      {materialsQuery.isSuccess && materials.length === 0 && (
        <p className="cf-empty">{t('MYPACKAGES.FILES.NO_MATERIALS')}</p>
      )}
      {materials.length > 0 && (
        <ul className="cf-list">{materials.map(renderMaterial)}</ul>
      )}
    </div>
  );

  const homeworkPanel = (
    <div className="cf-panel">
      <div className="cf-panel__bar">
        <p className="cf-panel__hint">
          {isTutor
            ? t('MYPACKAGES.FILES.HOMEWORK_HINT_TUTOR', { name: personName })
            : t('MYPACKAGES.FILES.HOMEWORK_HINT_FAMILY')}
        </p>
        {isTutor && courseId && (
          <Button
            variant="contained"
            startIcon={<AddTaskRounded />}
            onClick={() => setAssignOpen(true)}
          >
            {t('MYPACKAGES.FILES.SET_HOMEWORK')}
          </Button>
        )}
      </div>
      {homeworkQuery.isLoading && loadingList}
      {homeworkQuery.isError && (
        <p className="cf-empty">{t('MYPACKAGES.FILES.HOMEWORK_FAILED')}</p>
      )}
      {homeworkQuery.isSuccess && homework.length === 0 && (
        <p className="cf-empty">{t('MYPACKAGES.FILES.NO_HOMEWORK')}</p>
      )}
      {homework.length > 0 && (
        <ul className="cf-list">
          {homework.map((assignment) => {
            const chip = statusChip(assignment, viewer, now);
            return (
              <li key={assignment.slug} className="cf-item cf-item--homework">
                <Link
                  to={`/homework/${assignment.slug}`}
                  className="cf-item__link"
                  onClick={onClose}
                >
                  <div className="cf-item__body">
                    <span className="cf-item__title" dir="auto">
                      {assignment.title}
                    </span>
                    <p className="cf-item__meta">
                      <span>
                        {t('MYPACKAGES.FILES.DUE', {
                          date: formatDay(assignment.due_at, i18n.language),
                        })}
                      </span>
                    </p>
                  </div>
                  <span className={`cf-chip cf-chip--${chip.tone}`}>
                    {t(`HOMEWORK.STATUS.${chip.key}`, chip.values)}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
      {homeworkQuery.hasNextPage && (
        <Button
          className="cf-more"
          onClick={() => homeworkQuery.fetchNextPage()}
          disabled={homeworkQuery.isFetchingNextPage}
        >
          {t('MYPACKAGES.FILES.MORE_HOMEWORK')}
        </Button>
      )}
    </div>
  );

  return (
    <>
      <Dialog
        open
        fullWidth
        maxWidth="sm"
        onClose={onClose}
        aria-labelledby="course-files-title"
        className="course-files"
      >
        <DialogTitle id="course-files-title" className="cf-title">
          <span className="cf-title__text">
            <span dir="auto">{courseName}</span>
            <span className="cf-title__with">
              {isTutor
                ? t('MYPACKAGES.FILES.WITH_STUDENT', { name: personName })
                : t('MYPACKAGES.FILES.WITH_TUTOR', { name: personName })}
            </span>
          </span>
          <IconButton
            aria-label={t('MATERIALS.UPLOAD.CANCEL')}
            onClick={onClose}
          >
            <Close />
          </IconButton>
        </DialogTitle>
        <Tabs
          value={tab}
          onChange={(_, value: CourseFilesTab) => setTab(value)}
          variant="fullWidth"
          className="cf-tabs"
        >
          <Tab
            value="materials"
            label={
              materialsQuery.isSuccess
                ? `${t('MYPACKAGES.FILES.MATERIALS')} (${materials.length})`
                : t('MYPACKAGES.FILES.MATERIALS')
            }
          />
          <Tab
            value="homework"
            label={
              homeworkQuery.isSuccess
                ? `${t('MYPACKAGES.FILES.HOMEWORK')} (${homeworkQuery.total})`
                : t('MYPACKAGES.FILES.HOMEWORK')
            }
          />
        </Tabs>
        <DialogContent className="cf-content">
          {tab === 'materials' ? materialsPanel : homeworkPanel}
        </DialogContent>
      </Dialog>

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
            contacts={contacts}
            initialPersonId={person.id}
            initialCourseId={courseId}
            headers={headers}
            handleClose={() => setUploadOpen(false)}
          />
        </Dialog>
      )}

      {assignOpen && courseId && (
        <Dialog
          maxWidth="sm"
          fullWidth
          open
          onClose={() => setAssignOpen(false)}
          aria-labelledby="assign-homework-title"
        >
          <AssignHomeworkModal
            fromSession={{ studentId: student.id, courseId }}
            handleClose={() => setAssignOpen(false)}
          />
        </Dialog>
      )}
    </>
  );
};

export default CourseFilesDialog;
