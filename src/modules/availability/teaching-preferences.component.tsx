import { FC } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, Skeleton } from '@mui/material';

import { useAppSelector } from '../../redux/store';
import { selectCurrentUser } from '../../redux/user/user.selectors';
import { useRtlClass } from '../../assets/utils/utils';
import { useInstructor } from '../../hooks/useInstructors';
import ProfilePreferences from '../user/edit-profile/profile-preferences/profile-preferences.component';
import WantsStudents from '../user/edit-profile/wants-students/wants-students.component';

import '../sessions/dashboard-shell.styles.scss';

/**
 * How a tutor likes to teach, beside their open times: how many students,
 * same-day trials, new students, the backup room (24 Dec 2026, moved here
 * from the profile).
 */
const TeachingPreferences: FC = () => {
  const { t } = useTranslation();
  const rtlClass = useRtlClass();
  const currentUser = useAppSelector(selectCurrentUser);
  const { data: tutor, isError } = useInstructor(
    currentUser?.id ?? 0,
    !!currentUser,
  );

  return (
    <section className={`teaching-preferences dashboard-page ${rtlClass}`}>
      <header className="dashboard-header">
        <div className="container dashboard-header__inner">
          <div className="dashboard-header__text">
            <h1 className="dashboard-header__title">
              {t('NAVIGATION.TUTOR.PREFERENCES')}
            </h1>
            <p className="dashboard-header__subtitle">
              {t('PROFILE.EDITPROFILE.PREFERENCES.SUBTITLE')}
            </p>
          </div>
        </div>
      </header>
      <div className="container dashboard-page__body">
        {isError && !tutor && (
          <Alert severity="error">{t('MY_PROFILE.LOAD_ERROR')}</Alert>
        )}
        {!tutor && !isError && <Skeleton variant="rounded" height={420} />}
        {tutor && (
          <>
            <ProfilePreferences instructor={tutor} />
            <WantsStudents tutorId={tutor.id} value={!!tutor.wants_students} />
          </>
        )}
      </div>
    </section>
  );
};

export default TeachingPreferences;
