import { FC } from 'react';
import { Dialog } from '@mui/material';

import { useMaterialContacts } from '../../hooks/useMaterials';
import AssignHomeworkModal from '../../modals/assign-homework-modal/assign-homework-modal.component';
import UploadMaterialsDialog from '../materials/upload-materials-dialog.component';

export type StudentWorkKind = 'material' | 'homework';

interface StudentWorkProps {
  studentId: number;
  kind: StudentWorkKind;
  /** The course picked to start with */
  courseId?: number;
  onClose: () => void;
}

/**
 * Upload a material or set homework for one student, from their card or
 * their page: the same forms as on Materials and Homework, the student
 * already picked.
 */
const StudentWork: FC<StudentWorkProps> = ({
  studentId,
  kind,
  courseId,
  onClose,
}) => {
  const contacts = useMaterialContacts(kind === 'material');
  // The upload form reads the picked student once, so it waits for the list
  if (kind === 'material' && !contacts.data) return null;

  return (
    <Dialog
      open
      fullWidth
      maxWidth="sm"
      onClose={onClose}
      aria-labelledby={
        kind === 'material' ? 'upload-materials-title' : 'assign-homework-title'
      }
    >
      {kind === 'material' ? (
        <UploadMaterialsDialog
          asTutor
          contacts={contacts.data ?? []}
          initialPersonId={studentId}
          initialCourseId={courseId}
          handleClose={onClose}
        />
      ) : (
        <AssignHomeworkModal
          fromSession={{ studentId, courseId }}
          handleClose={onClose}
        />
      )}
    </Dialog>
  );
};

export default StudentWork;
