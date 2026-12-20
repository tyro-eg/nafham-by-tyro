import { FC, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Dialog,
  DialogContent,
  DialogTitle,
  IconButton,
  Tab,
  Tabs,
} from '@mui/material';
import { Close } from '@mui/icons-material';

import type { Package } from '../../../assets/types';
import { useCourseFiles } from './useCourseFiles';
import CourseMaterialsPanel from './course-materials-panel.component';
import CourseHomeworkPanel from './course-homework-panel.component';

import './course-files-dialog.styles.scss';

export type CourseFilesTab = 'materials' | 'homework';

interface CourseFilesDialogProps {
  packageData: Package;
  isTutor: boolean;
  initialTab: CourseFilesTab;
  onClose: () => void;
}

/**
 * One course's shared files and homework, from its card on My Courses.
 * Both sides upload files here (the same files as the Materials page);
 * homework opens on its own page, and a tutor sets new homework for this
 * student and course.
 */
const CourseFilesDialog: FC<CourseFilesDialogProps> = ({
  packageData,
  isTutor,
  initialTab,
  onClose,
}) => {
  const { t } = useTranslation();
  const [tab, setTab] = useState<CourseFilesTab>(initialTab);
  const files = useCourseFiles(packageData, isTutor);
  const { materialsQuery, homeworkQuery } = files;

  return (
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
          <span dir="auto">{files.courseName}</span>
          <span className="cf-title__with">
            {isTutor
              ? t('MYPACKAGES.FILES.WITH_STUDENT', { name: files.personName })
              : t('MYPACKAGES.FILES.WITH_TUTOR', { name: files.personName })}
          </span>
        </span>
        <IconButton aria-label={t('MATERIALS.UPLOAD.CANCEL')} onClick={onClose}>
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
              ? `${t('MYPACKAGES.FILES.MATERIALS')} (${materialsQuery.count})`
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
        {tab === 'materials' ? (
          <CourseMaterialsPanel files={files} isTutor={isTutor} />
        ) : (
          <CourseHomeworkPanel
            files={files}
            isTutor={isTutor}
            studentId={packageData.student.id}
            onLeave={onClose}
          />
        )}
      </DialogContent>
    </Dialog>
  );
};

export default CourseFilesDialog;
