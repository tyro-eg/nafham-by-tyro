import { FC, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  MenuItem,
  Skeleton,
  TextField,
  Tooltip,
} from '@mui/material';
import {
  DeleteOutlineRounded,
  DescriptionRounded,
  ImageRounded,
  OpenInNewRounded,
  PictureAsPdfRounded,
  SlideshowRounded,
  TableChartRounded,
  UploadFileRounded,
} from '@mui/icons-material';

import { useAppSelector } from '../../redux/store';
import { selectCurrentUser } from '../../redux/user/user.selectors';
import {
  sharedByMe,
  useDeleteMaterial,
  useMaterialContacts,
  useMaterials,
  type Material,
} from '../../hooks/useMaterials';
import { assignmentErrorMessage } from '../../hooks/useAssignments';
import {
  ALL_CHILDREN,
  getActiveChildId,
  onActiveChildChange,
} from '../../lib/family-child';
import { useRtlClass } from '../../assets/utils/utils';
import { snackActions } from '../../assets/utils/toaster';
import { formatFileSize } from '../homework/homework.utils';
import UploadMaterialsDialog from './upload-materials-dialog.component';
import { fileKind, formatDay } from './materials.utils';
import emptyArt from '../../assets/images/newLanding/rafiki.svg?url';

import './materials.styles.scss';

const ALL = 'all';
type Direction = 'all' | 'sent' | 'received';
const DIRECTIONS: Direction[] = ['all', 'sent', 'received'];

const KIND_ICONS = {
  pdf: PictureAsPdfRounded,
  image: ImageRounded,
  slides: SlideshowRounded,
  sheet: TableChartRounded,
  doc: DescriptionRounded,
};

/**
 * Materials: files a tutor and a student share with each other. A tutor
 * uploads for one of their students; a student, or a parent for the picked
 * child, uploads for one of their teachers. Everyone sees both directions,
 * filters by person and by who sent it, and deletes only their own uploads.
 */
const Materials: FC = () => {
  const { t, i18n } = useTranslation();
  const rtlClass = useRtlClass();
  const currentUser = useAppSelector(selectCurrentUser);
  const asTutor = currentUser?.type === 'Tutor';
  const isParent = currentUser?.type === 'Parent';
  // A parent uploads for one picked child, not for every child at once
  const [activeChild, setActiveChild] = useState(() =>
    isParent ? getActiveChildId() : null,
  );
  useEffect(
    () =>
      isParent
        ? onActiveChildChange(() => setActiveChild(getActiveChildId()))
        : undefined,
    [isParent],
  );
  const canUpload = !isParent || typeof activeChild === 'number';

  const [personId, setPersonId] = useState(ALL);
  const [direction, setDirection] = useState<Direction>('all');
  const [uploadOpen, setUploadOpen] = useState(false);
  const [toDelete, setToDelete] = useState<Material | null>(null);

  const materialsQuery = useMaterials(
    personId === ALL
      ? {}
      : asTutor
        ? { student_id: Number(personId) }
        : { tutor_id: Number(personId) },
  );
  const contactsQuery = useMaterialContacts(canUpload);
  const deleteMaterial = useDeleteMaterial();

  useEffect(() => {
    if (materialsQuery.isError) {
      snackActions.error(
        assignmentErrorMessage(
          materialsQuery.error,
          t('MATERIALS.LOAD_FAILED'),
        ),
      );
    }
  }, [materialsQuery.isError, materialsQuery.error, t]);

  const contacts = useMemo(
    () => contactsQuery.data ?? [],
    [contactsQuery.data],
  );
  const materials = useMemo(() => {
    const all = materialsQuery.data?.data ?? [];
    if (direction === 'all') return all;
    return all.filter((m) => sharedByMe(m, asTutor) === (direction === 'sent'));
  }, [materialsQuery.data, direction, asTutor]);

  // The people to filter on: whoever appears in the files, plus contacts
  const people = useMemo(() => {
    const byId = new Map<number, string>();
    contacts.forEach((c) => byId.set(c.id, c.name));
    (materialsQuery.data?.data ?? []).forEach((m) => {
      const other = asTutor ? m.student : m.tutor;
      byId.set(other.id, other.name);
    });
    return [...byId.entries()]
      .map(([id, name]) => ({ id, name }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [contacts, materialsQuery.data, asTutor]);

  const loading = materialsQuery.isLoading;
  const filtered = personId !== ALL || direction !== 'all';

  const fromWords = (material: Material) => {
    if (sharedByMe(material, asTutor)) {
      if (material.uploaded_as === 'parent' && !isParent) {
        return t('MATERIALS.CARD.FROM_PARENT', {
          name: material.uploaded_by.name,
        });
      }
      return material.can_delete
        ? t('MATERIALS.CARD.FROM_YOU')
        : t('MATERIALS.CARD.FROM', { name: material.uploaded_by.name });
    }
    return material.uploaded_as === 'parent'
      ? t('MATERIALS.CARD.FROM_PARENT', { name: material.uploaded_by.name })
      : t('MATERIALS.CARD.FROM', { name: material.uploaded_by.name });
  };

  const confirmDelete = async () => {
    if (!toDelete) return;
    try {
      await deleteMaterial.mutateAsync(toDelete.id);
      snackActions.success(t('MATERIALS.DELETE.DONE'));
      setToDelete(null);
    } catch (err) {
      snackActions.error(
        assignmentErrorMessage(err, t('MATERIALS.DELETE.FAILED')),
      );
    }
  };

  const renderCard = (material: Material) => {
    const Icon = KIND_ICONS[fileKind(material)];
    const person = asTutor ? material.student : material.tutor;
    const mine = sharedByMe(material, asTutor);

    return (
      <li key={material.id} className="mt-card">
        <div className={`mt-card__icon mt-card__icon--${fileKind(material)}`}>
          <Icon aria-hidden="true" />
        </div>
        <div className="mt-card__body">
          <a
            className="mt-card__title"
            href={material.file?.url}
            target="_blank"
            rel="noopener noreferrer"
            dir="auto"
          >
            {material.title}
            <OpenInNewRounded aria-hidden="true" />
          </a>
          <p className="mt-card__meta">
            <span className={`mt-chip mt-chip--${mine ? 'sent' : 'received'}`}>
              {fromWords(material)}
            </span>
            <span>
              {asTutor
                ? t('MATERIALS.CARD.FOR_STUDENT')
                : t('MATERIALS.CARD.TEACHER')}{' '}
              <strong>{person.name}</strong>
            </span>
            {isParent && (
              <span className="mt-chip mt-chip--child">
                {material.student.name}
              </span>
            )}
            {material.homework.map((homework) => (
              <Link
                key={homework.slug}
                className="mt-chip mt-chip--homework"
                to={`/homework/${homework.slug}`}
              >
                {t('MATERIALS.CARD.HOMEWORK', { title: homework.title })}
              </Link>
            ))}
            {material.source === 'chat' && (
              <span className="mt-chip mt-chip--chat">
                {t('MATERIALS.CARD.FROM_CHAT')}
              </span>
            )}
            {material.grade_subject && (
              <span dir="auto">{material.grade_subject.full_course_name}</span>
            )}
            <span>{formatDay(material.created_at, i18n.language)}</span>
            {material.file && (
              <span>{formatFileSize(material.file.byte_size)}</span>
            )}
          </p>
          {material.note && (
            <p className="mt-card__note" dir="auto">
              {material.note}
            </p>
          )}
        </div>
        {material.can_delete && (
          <Tooltip title={t('MATERIALS.DELETE.ACTION')}>
            <IconButton
              className="mt-card__delete"
              aria-label={t('MATERIALS.DELETE.ACTION_NAMED', {
                name: material.title,
              })}
              onClick={() => setToDelete(material)}
            >
              <DeleteOutlineRounded />
            </IconButton>
          </Tooltip>
        )}
      </li>
    );
  };

  const uploadButton = (
    <Button
      variant="contained"
      className="mt-header__upload"
      startIcon={<UploadFileRounded />}
      onClick={() => setUploadOpen(true)}
      disabled={!canUpload || contacts.length === 0}
    >
      {t('MATERIALS.UPLOAD.ACTION')}
    </Button>
  );

  return (
    <div className={`materials ${rtlClass}`}>
      <div className="container mt-container">
        <header className="mt-header">
          <div>
            <h1 className="mt-header__title">
              {t('MATERIALS.TITLE')}
              {!loading && (
                <span className="mt-header__count">
                  {materialsQuery.data?.meta?.count ?? materials.length}
                </span>
              )}
            </h1>
            <p className="mt-header__subtitle">
              {asTutor
                ? t('MATERIALS.SUBTITLE_TUTOR')
                : t('MATERIALS.SUBTITLE_STUDENT')}
            </p>
            {isParent && activeChild === ALL_CHILDREN && (
              <p className="mt-header__hint">{t('MATERIALS.PICK_CHILD')}</p>
            )}
            {canUpload && contactsQuery.isSuccess && contacts.length === 0 && (
              <p className="mt-header__hint">
                {asTutor
                  ? t('MATERIALS.NO_STUDENTS')
                  : t('MATERIALS.NO_TEACHERS')}
              </p>
            )}
          </div>
          {uploadButton}
        </header>

        <div className="mt-toolbar">
          <TextField
            select
            size="small"
            className="mt-toolbar__select"
            value={personId}
            onChange={(e) => setPersonId(e.target.value)}
            aria-label={
              asTutor ? t('MATERIALS.STUDENT') : t('MATERIALS.TEACHER')
            }
          >
            <MenuItem value={ALL}>
              {asTutor
                ? t('MATERIALS.ALL_STUDENTS')
                : t('MATERIALS.ALL_TEACHERS')}
            </MenuItem>
            {people.map((person) => (
              <MenuItem key={person.id} value={String(person.id)}>
                {person.name}
              </MenuItem>
            ))}
          </TextField>
          <div className="mt-segment" role="group">
            {DIRECTIONS.map((key) => (
              <button
                key={key}
                type="button"
                className={`mt-segment__btn${direction === key ? ' mt-segment__btn--on' : ''}`}
                aria-pressed={direction === key}
                onClick={() => setDirection(key)}
              >
                {t(`MATERIALS.FILTER.${key.toUpperCase()}`)}
              </button>
            ))}
          </div>
        </div>

        {loading && (
          <div className="mt-list">
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} variant="rounded" height={96} />
            ))}
          </div>
        )}

        {!loading && materials.length === 0 && (
          <div className="mt-empty">
            <img src={emptyArt} alt="" />
            <h2>
              {filtered
                ? t('MATERIALS.NO_MATCH_TITLE')
                : t('MATERIALS.EMPTY_TITLE')}
            </h2>
            <p>
              {filtered
                ? t('MATERIALS.NO_MATCH_TEXT')
                : asTutor
                  ? t('MATERIALS.EMPTY_TEXT_TUTOR')
                  : t('MATERIALS.EMPTY_TEXT_STUDENT')}
            </p>
            {!filtered && canUpload && contacts.length > 0 && uploadButton}
          </div>
        )}

        {!loading && materials.length > 0 && (
          <ul className="mt-list">{materials.map(renderCard)}</ul>
        )}
      </div>

      {uploadOpen && (
        <Dialog
          maxWidth="sm"
          fullWidth
          open
          onClose={() => setUploadOpen(false)}
          aria-labelledby="upload-materials-title"
        >
          <UploadMaterialsDialog
            asTutor={asTutor}
            contacts={contacts}
            initialPersonId={personId === ALL ? null : Number(personId)}
            handleClose={() => setUploadOpen(false)}
          />
        </Dialog>
      )}

      {toDelete && (
        <Dialog open onClose={() => setToDelete(null)} maxWidth="xs" fullWidth>
          <DialogTitle>{t('MATERIALS.DELETE.TITLE')}</DialogTitle>
          <DialogContent>
            {t('MATERIALS.DELETE.TEXT', { name: toDelete.title })}
          </DialogContent>
          <DialogActions>
            <Button
              onClick={() => setToDelete(null)}
              disabled={deleteMaterial.isPending}
            >
              {t('MATERIALS.DELETE.KEEP')}
            </Button>
            <Button
              color="error"
              variant="contained"
              onClick={confirmDelete}
              disabled={deleteMaterial.isPending}
            >
              {t('MATERIALS.DELETE.CONFIRM')}
            </Button>
          </DialogActions>
        </Dialog>
      )}
    </div>
  );
};

export default Materials;
