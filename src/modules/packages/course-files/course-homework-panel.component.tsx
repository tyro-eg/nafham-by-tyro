import { FC, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Button, Dialog } from '@mui/material';
import { AddTaskRounded } from '@mui/icons-material';

import { statusChip } from '../../homework/homework.utils';
import { formatDay } from '../../materials/materials.utils';
import AssignHomeworkModal from '../../../modals/assign-homework-modal/assign-homework-modal.component';
import { LoadingList } from './loading-list.component';
import type { CourseFiles } from './useCourseFiles';

interface CourseHomeworkPanelProps {
  files: CourseFiles;
  isTutor: boolean;
  studentId: number;
  /** Opening a homework leaves the dialog for its page */
  onLeave: () => void;
}

/** The course's homework; a tutor sets new homework for this student and course */
const CourseHomeworkPanel: FC<CourseHomeworkPanelProps> = ({
  files,
  isTutor,
  studentId,
  onLeave,
}) => {
  const { t, i18n } = useTranslation();
  const [assignOpen, setAssignOpen] = useState(false);
  const { homeworkQuery, personName, courseId } = files;
  const homework = homeworkQuery.assignments;
  const viewer = isTutor ? 'tutor' : 'student';
  const now = new Date();

  return (
    <div className="cf-panel">
      <div className="cf-panel__bar">
        <p className="cf-panel__hint">
          {isTutor
            ? t('MYPACKAGES.FILES.HOMEWORK_HINT_TUTOR', { name: personName })
            : t('MYPACKAGES.FILES.HOMEWORK_HINT_FAMILY')}
        </p>
        {isTutor && (
          <Button
            variant="contained"
            startIcon={<AddTaskRounded />}
            onClick={() => setAssignOpen(true)}
          >
            {t('MYPACKAGES.FILES.SET_HOMEWORK')}
          </Button>
        )}
      </div>
      {homeworkQuery.isLoading && <LoadingList />}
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
                  onClick={onLeave}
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
          {t('MYPACKAGES.FILES.SHOW_MORE')}
        </Button>
      )}

      {assignOpen && (
        <Dialog
          maxWidth="sm"
          fullWidth
          open
          onClose={() => setAssignOpen(false)}
          aria-labelledby="assign-homework-title"
        >
          <AssignHomeworkModal
            fromSession={{ studentId, courseId }}
            handleClose={() => setAssignOpen(false)}
          />
        </Dialog>
      )}
    </div>
  );
};

export default CourseHomeworkPanel;
