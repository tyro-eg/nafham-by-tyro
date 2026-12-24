import { FC, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@mui/material';
import {
  ChatBubbleOutlineRounded,
  VisibilityRounded,
} from '@mui/icons-material';
import { Link, useNavigate, useParams } from 'react-router-dom';

import { useAppSelector } from '../../../redux/store';
import { selectCurrentUser } from '../../../redux/user/user.selectors';
import {
  useCanMessage,
  useStartConversation,
} from '../../../hooks/useStreamChat';
import { useInstructor } from '../../../hooks/useInstructors';
import { useSlots } from '../../../hooks/useCalendar';
import { Instructor } from '../../../assets/types';
import AppCard from '../../../component/card/app-card.component';
import ProfileCalendar from './profile-calendar-container/profile-calendar-container.component';
import ProfileReviewsList from './profile-reviews-list/profile-reviews-list.component';
import ProfileInfo from './profile-info/profile-info.component';
import ProfileFields from './profile-fields/profile-fields.component';

import './index.scss';

export type ProfileInfoType = {
  full_name?: string;
  bio?: string;
  number_of_reviews?: number;
  video_url?: string;
  avatar?: string;
  average_rating?: number;
  online?: boolean;
  rate?: number;
  number_of_students?: number;
  number_of_sessions?: number;
  number_of_hours?: number;
};

export type UserInfoType =
  | {
      bio?: string;
      video_url?: string;
      avatar?: File | string;
      slots: any[];
    }
  | undefined;

const ignore = () => undefined;

/** A tutor's profile as families see it */
const EditProfile: FC = () => {
  const { t } = useTranslation();
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const currentUser = useAppSelector(selectCurrentUser);
  // A tutor looks at their own page as families see it; editing is on /my_profile
  const isOwn = Number(currentUser?.id) === Number(id);
  const chat = useStartConversation();

  const [profileData, setProfileData] = useState<any>({});
  const [profileReviewsData, setProfileReviewsData] = useState<any[]>([]);
  const [profileInfoData, setProfileInfoData] = useState<ProfileInfoType>({});
  const [profilePackagesData, setProfilePackagesData] = useState<any>([]);
  // Memoize dates to prevent infinite re-fetches
  const dateRange = useMemo(() => {
    const from = new Date().toISOString();
    const to = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();
    return { from, to };
  }, []); // Empty deps array means this only runs once on mount

  // Use TanStack Query hooks
  const { data: instructor } = useInstructor(id!, !!id);
  const canMessage = useCanMessage(instructor?.id);
  // No `= []` here: a new array on every render would run the effect forever
  const { data: slots } = useSlots(
    Number(id),
    dateRange.from,
    dateRange.to,
    !!id,
  );

  useEffect(() => {
    if (instructor) {
      setProfileData({ ...instructor, slots: slots ?? [] });
      setProfileReviewsData(instructor?.tutor_reviews!);
      setProfileInfoData(initProfileInfoObj(instructor));
      if (instructor.tutor_packages) {
        setProfilePackagesData(instructor.tutor_packages);
      }
    }
  }, [instructor, slots]);

  const initProfileInfoObj = (
    profile: Partial<Instructor>,
  ): ProfileInfoType => ({
    full_name: profile?.first_name + ' ' + profile?.last_name,
    bio: profile?.bio,
    number_of_reviews: profile?.number_of_reviews,
    video_url: profile?.video_url,
    avatar: profile?.avatar,
    average_rating: profile?.average_rating,
    online: !!profile?.online,
    rate: profile?.rate_to_display,
    number_of_students: profile?.number_of_students,
    number_of_sessions: profile?.number_of_sessions,
    number_of_hours: profile?.number_of_hours,
  });

  // The free trial is booked in the trial flow, with this tutor listed first
  const openFreeTrialModal = () =>
    navigate(id ? `/trial?tutor=${id}` : '/trial');

  const freeTrailCardFlag = () =>
    profileData?.free_trial?.enabled &&
    !profileData?.free_trial?.claimed &&
    profilePackagesData?.filter((el: any) => el.type === 'TrialPackage')
      .length > 0;

  return (
    <>
      <section className="profile">
        {isOwn && (
          <div className="container profile__preview">
            <VisibilityRounded aria-hidden="true" />
            <span>{t('MY_PROFILE.PREVIEW_NOTE')}</span>
            <Button component={Link} to="/my_profile" size="small">
              {t('MY_PROFILE.PREVIEW_EDIT')}
            </Button>
          </div>
        )}
        <ProfileInfo
          data={profileInfoData}
          editMode={false}
          getProfileInfo={ignore}
        />
        <div className="profile__container container">
          {currentUser?.type === 'Student' && !!instructor && canMessage && (
            <div className="profile__visitor-actions">
              <Button
                variant="outlined"
                color="secondary"
                startIcon={<ChatBubbleOutlineRounded />}
                disabled={chat.isStarting}
                className="profile__message"
                onClick={() =>
                  chat.startConversation(
                    instructor.id,
                    instructor.grade_subjects?.[0]?.full_course_name,
                  )
                }
              >
                {t('MESSAGES.MESSAGE_BUTTON')}
              </Button>
            </div>
          )}
          <div className="profile__fieldsTrail">
            {!!instructor?.grade_subjects?.length && (
              <div
                className={`profile__fieldsTrail-fields ${
                  freeTrailCardFlag() ? 'withTrial' : ''
                }`}
              >
                <ProfileFields fields={instructor.grade_subjects || []} />
              </div>
            )}
            {freeTrailCardFlag() && (
              <div className="profile__fieldsTrail-trial">
                <AppCard
                  title={t('CARDS.FREE_TRIAL.TITLE')}
                  label={t('CARDS.FREE_TRIAL.LABEL')}
                  type="primary"
                  onClickButton={openFreeTrialModal}
                >
                  <p>{t('CARDS.FREE_TRIAL.BODY')}.</p>
                </AppCard>
              </div>
            )}
          </div>
          <div className="profile__calendar">
            <h2 className="profile__calendar__title">
              {t('PROFILE.INSTRUCTOR_AVAILABILITY')}
            </h2>
            <div className="profile__calendar__slots">
              <ProfileCalendar
                showEditMode={false}
                editModeFlag={false}
                toggleEditMode={ignore}
                getProfileInfo={ignore}
                updateSlots={0}
                instructorId={id!}
              />
            </div>
          </div>
          {profileReviewsData?.length > 0 && (
            <div className="profile__reviews">
              <h2 className="profile__reviews__title">
                {t('COURSES.COURSE_REVIEWS.REVIEWS')}
              </h2>
              <div className="profile__reviews__container">
                <ProfileReviewsList profileReviews={profileReviewsData} />
              </div>
            </div>
          )}
        </div>
      </section>
    </>
  );
};

export default EditProfile;
