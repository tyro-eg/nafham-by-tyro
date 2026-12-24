import { FC, FormEvent, ReactNode, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  Alert,
  Avatar,
  Button,
  Dialog,
  IconButton,
  Skeleton,
  TextField,
} from '@mui/material';
import {
  CheckCircleRounded,
  EditCalendarRounded,
  EditRounded,
  OndemandVideoRounded,
  PersonRounded,
  PhotoCameraRounded,
  RadioButtonUncheckedRounded,
  SchoolRounded,
  StarRounded,
  TuneRounded,
  VisibilityRounded,
} from '@mui/icons-material';

import { useAppSelector } from '../../redux/store';
import { selectCurrentUser } from '../../redux/user/user.selectors';
import { useRtlClass } from '../../assets/utils/utils';
import { useSlots } from '../../hooks/useCalendar';
import {
  useInstructor,
  useUpdateTutorProfile,
} from '../../hooks/useInstructors';
import RatingSummary from '../../component/rating-summary/rating-summary.component';
import EditProfileImageModal from '../../modals/edit-profile-image/edit-profile-image.modal';
import { courseParts } from '../dashboard/dashboard.utils';
import { getYoutubeId } from '../user/edit-profile/edit-profile.utils';
import { ProfileStep, profileSteps, videoIdOf } from './my-profile.utils';

import './my-profile.styles.scss';

const DAY_MS = 24 * 60 * 60 * 1000;

type Editing = 'bio' | 'video' | null;

interface PanelProps {
  title: string;
  icon: ReactNode;
  action?: ReactNode;
  children: ReactNode;
}

const Panel: FC<PanelProps> = ({ title, icon, action, children }) => (
  <section className="mp-panel">
    <header className="mp-panel__head">
      <h2 className="mp-panel__title">
        <span aria-hidden="true">{icon}</span>
        {title}
      </h2>
      {action}
    </header>
    {children}
  </section>
);

/**
 * A tutor's own profile (24 Dec 2026): what families see, each part edited
 * and saved in its place. Open times and teaching preferences have their
 * own pages under Availability, so here they are only a link away.
 */
const MyProfile: FC = () => {
  const { t, i18n } = useTranslation();
  const rtlClass = useRtlClass();
  const currentUser = useAppSelector(selectCurrentUser);
  const tutorId = currentUser?.id ?? 0;
  const { data: tutor, isError } = useInstructor(tutorId, !!currentUser);
  const update = useUpdateTutorProfile();
  const locale = `${i18n.language}-u-nu-latn`;

  // Open times in the next 30 days count as "you can be booked"
  const range = useMemo(() => {
    const now = Date.now();
    return {
      from: new Date(now).toISOString(),
      to: new Date(now + 30 * DAY_MS).toISOString(),
    };
  }, []);
  const slots = useSlots(tutorId, range.from, range.to, !!currentUser);

  const [editing, setEditing] = useState<Editing>(null);
  const [draft, setDraft] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [pictureOpen, setPictureOpen] = useState(false);
  const aboutRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLDivElement>(null);

  if (!tutor) {
    return (
      <section className={`my-profile ${rtlClass}`}>
        <div className="container mp-container">
          {isError ? (
            <Alert severity="error">{t('MY_PROFILE.LOAD_ERROR')}</Alert>
          ) : (
            <Skeleton variant="rounded" height={420} />
          )}
        </div>
      </section>
    );
  }

  const name = `${tutor.first_name} ${tutor.last_name}`.trim();
  const video = videoIdOf(tutor.video_url);
  const rating = Number(tutor.average_rating) || 0;
  const reviews = [...(tutor.tutor_reviews ?? [])].sort((a, b) =>
    b.created_at.localeCompare(a.created_at),
  );
  const courses = (tutor.grade_subjects ?? [])
    .map((field) => ({
      key: field.id,
      ...courseParts(field.full_course_name ?? ''),
    }))
    .filter((course) => course.subject);
  const bySubject = [...new Set(courses.map((course) => course.subject))].map(
    (subject) => ({
      subject,
      levels: courses
        .filter((course) => course.subject === subject && course.level)
        .map((course) => course.level),
    }),
  );

  // While the times load, the step isn't called missing
  const steps = profileSteps(tutor, !slots.isSuccess || slots.data.length > 0);
  const doneSteps = steps.filter((step) => step.done).length;

  const startEdit = (what: 'bio' | 'video') => {
    setError(null);
    setDraft(
      what === 'bio'
        ? (tutor.bio ?? '')
        : video
          ? `https://www.youtube.com/watch?v=${video}`
          : '',
    );
    setEditing(what);
    (what === 'bio' ? aboutRef : videoRef).current?.scrollIntoView({
      behavior: 'smooth',
      block: 'center',
    });
  };

  const save = async (event: FormEvent) => {
    event.preventDefault();
    const text = draft.trim();
    const videoId = text ? getYoutubeId(text) : '';
    if (editing === 'video' && videoId === 'error') {
      setError(t('MY_PROFILE.VIDEO_INVALID'));
      return;
    }
    try {
      await update.mutateAsync({
        id: tutor.id,
        userData: {
          tutor: editing === 'bio' ? { bio: text } : { video_url: videoId },
        },
      });
      setEditing(null);
    } catch {
      setError(t('MY_PROFILE.SAVE_ERROR'));
    }
  };

  const form = (what: 'bio' | 'video') => (
    <form className="mp-form" onSubmit={save}>
      <TextField
        fullWidth
        autoFocus
        multiline={what === 'bio'}
        minRows={what === 'bio' ? 5 : undefined}
        value={draft}
        onChange={(event) => {
          setDraft(event.target.value);
          setError(null);
        }}
        placeholder={
          what === 'bio'
            ? t('MY_PROFILE.ABOUT_PLACEHOLDER')
            : 'https://www.youtube.com/watch?v=…'
        }
        error={!!error}
        helperText={error ?? (what === 'video' && t('MY_PROFILE.VIDEO_HINT'))}
        slotProps={{
          htmlInput: {
            'aria-label': t(
              what === 'bio' ? 'MY_PROFILE.ABOUT' : 'MY_PROFILE.VIDEO',
            ),
            dir: what === 'bio' ? 'auto' : 'ltr',
          },
        }}
      />
      <div className="mp-form__actions">
        <Button onClick={() => setEditing(null)} disabled={update.isPending}>
          {t('MODALS.ACTIONS.CANCEL')}
        </Button>
        <Button type="submit" variant="contained" disabled={update.isPending}>
          {t('MY_PROFILE.SAVE')}
        </Button>
      </div>
    </form>
  );

  const editButton = (what: 'bio' | 'video') =>
    editing !== what && (
      <Button
        size="small"
        startIcon={<EditRounded />}
        onClick={() => startEdit(what)}
        disabled={update.isPending}
      >
        {t('MY_PROFILE.EDIT')}
      </Button>
    );

  const stepAction: Record<ProfileStep, ReactNode> = {
    PICTURE: (
      <Button size="small" onClick={() => setPictureOpen(true)}>
        {t('MY_PROFILE.ADD')}
      </Button>
    ),
    ABOUT: (
      <Button size="small" onClick={() => startEdit('bio')}>
        {t('MY_PROFILE.ADD')}
      </Button>
    ),
    VIDEO: (
      <Button size="small" onClick={() => startEdit('video')}>
        {t('MY_PROFILE.ADD')}
      </Button>
    ),
    TIMES: (
      <Button size="small" component={Link} to="/availability">
        {t('MY_PROFILE.ADD')}
      </Button>
    ),
  };

  const stats = [
    {
      key: 'STUDENTS',
      value: (tutor.number_of_students ?? 0).toLocaleString(locale),
    },
    {
      key: 'SESSIONS',
      value: (tutor.number_of_sessions ?? 0).toLocaleString(locale),
    },
    {
      key: 'HOURS',
      value: (tutor.number_of_hours ?? 0).toLocaleString(locale),
    },
    { key: 'RATING', value: rating ? rating.toFixed(1) : '–' },
  ];

  return (
    <section className={`my-profile ${rtlClass}`}>
      <div className="container mp-container">
        <header className="mp-hero">
          <div className="mp-hero__cover" aria-hidden="true" />
          <div className="mp-hero__body">
            <div className="mp-hero__picture">
              <Avatar src={tutor.avatar} alt="" className="mp-hero__avatar">
                {`${tutor.first_name?.[0] ?? ''}${tutor.last_name?.[0] ?? ''}`}
              </Avatar>
              <IconButton
                className="mp-hero__camera"
                aria-label={t('MY_PROFILE.CHANGE_PICTURE')}
                onClick={() => setPictureOpen(true)}
              >
                <PhotoCameraRounded fontSize="small" />
              </IconButton>
            </div>
            <div className="mp-hero__text">
              <h1 className="mp-hero__name" dir="auto">
                {name}
              </h1>
              <p className="mp-hero__subjects" dir="auto">
                {bySubject.length > 0
                  ? bySubject.map((entry) => entry.subject).join(' · ')
                  : t('TUTOR_DASHBOARD.ROLE')}
              </p>
            </div>
            <Button
              component={Link}
              to={`/profile/${tutor.id}`}
              variant="outlined"
              startIcon={<VisibilityRounded />}
              className="mp-hero__preview"
            >
              {t('MY_PROFILE.PREVIEW')}
            </Button>
          </div>
          <dl className="mp-stats">
            {stats.map((stat) => (
              <div key={stat.key}>
                <dt>{t(`MY_PROFILE.STATS.${stat.key}`)}</dt>
                <dd>{stat.value}</dd>
              </div>
            ))}
          </dl>
        </header>

        {doneSteps < steps.length && (
          <section className="mp-steps" aria-labelledby="mp-steps-title">
            <div className="mp-steps__head">
              <h2 id="mp-steps-title">{t('MY_PROFILE.STEPS.TITLE')}</h2>
              <span>
                {t('MY_PROFILE.STEPS.DONE', {
                  done: doneSteps,
                  total: steps.length,
                })}
              </span>
            </div>
            <span className="mp-steps__track" aria-hidden="true">
              <span style={{ width: `${(doneSteps / steps.length) * 100}%` }} />
            </span>
            <ul>
              {steps.map((step) => (
                <li key={step.key} className={step.done ? 'is-done' : ''}>
                  {step.done ? (
                    <CheckCircleRounded aria-hidden="true" />
                  ) : (
                    <RadioButtonUncheckedRounded aria-hidden="true" />
                  )}
                  <span>{t(`MY_PROFILE.STEPS.${step.key}`)}</span>
                  {!step.done && stepAction[step.key]}
                </li>
              ))}
            </ul>
          </section>
        )}

        <div className="mp-grid">
          <div className="mp-col">
            <div ref={aboutRef}>
              <Panel
                title={t('MY_PROFILE.ABOUT')}
                icon={<PersonRounded />}
                action={editButton('bio')}
              >
                {editing === 'bio' ? (
                  form('bio')
                ) : tutor.bio?.trim() ? (
                  <p className="mp-about" dir="auto">
                    {tutor.bio}
                  </p>
                ) : (
                  <p className="mp-empty">{t('MY_PROFILE.ABOUT_EMPTY')}</p>
                )}
              </Panel>
            </div>

            <Panel title={t('MY_PROFILE.TEACHES')} icon={<SchoolRounded />}>
              {bySubject.length === 0 ? (
                <p className="mp-empty">{t('MY_PROFILE.TEACHES_EMPTY')}</p>
              ) : (
                <ul className="mp-subjects">
                  {bySubject.map((entry) => (
                    <li key={entry.subject}>
                      <strong dir="auto">{entry.subject}</strong>
                      <span className="mp-chips">
                        {entry.levels.map((level) => (
                          <span key={level} dir="auto">
                            {level}
                          </span>
                        ))}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
              <p className="mp-note">{t('MY_PROFILE.TEACHES_NOTE')}</p>
            </Panel>

            <Panel title={t('MY_PROFILE.REVIEWS')} icon={<StarRounded />}>
              {rating > 0 && (
                <div className="mp-rating">
                  <RatingSummary
                    value={rating}
                    count={tutor.number_of_reviews}
                    size="medium"
                  />
                </div>
              )}
              {reviews.length === 0 ? (
                <p className="mp-empty">{t('TUTOR_DASHBOARD.REVIEWS.EMPTY')}</p>
              ) : (
                <ul className="mp-reviews">
                  {reviews.map((review) => (
                    <li key={review.id}>
                      <div>
                        <strong dir="auto">{review.student}</strong>
                        <RatingSummary value={review.rating} wholeStars />
                      </div>
                      <p dir="auto">{review.text}</p>
                      <span>
                        {new Date(review.created_at).toLocaleDateString(
                          locale,
                          { day: 'numeric', month: 'short', year: 'numeric' },
                        )}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </Panel>
          </div>

          <aside className="mp-col">
            <div ref={videoRef}>
              <Panel
                title={t('MY_PROFILE.VIDEO')}
                icon={<OndemandVideoRounded />}
                action={editButton('video')}
              >
                {editing === 'video' ? (
                  form('video')
                ) : video ? (
                  <iframe
                    className="mp-video"
                    title={t('MY_PROFILE.VIDEO')}
                    src={`https://www.youtube.com/embed/${video}`}
                    allow="encrypted-media"
                    allowFullScreen
                  />
                ) : (
                  <p className="mp-empty">{t('MY_PROFILE.VIDEO_EMPTY')}</p>
                )}
              </Panel>
            </div>

            <nav className="mp-links" aria-label={t('NAVIGATION.AVAILABILITY')}>
              <Link to="/availability">
                <EditCalendarRounded aria-hidden="true" />
                <span>
                  <strong>{t('NAVIGATION.TUTOR.OPEN_TIMES')}</strong>
                  {t('MY_PROFILE.TIMES_TEXT')}
                </span>
              </Link>
              <Link to="/availability/preferences">
                <TuneRounded aria-hidden="true" />
                <span>
                  <strong>{t('NAVIGATION.TUTOR.PREFERENCES')}</strong>
                  {t('MY_PROFILE.PREFERENCES_TEXT')}
                </span>
              </Link>
            </nav>
          </aside>
        </div>
      </div>

      <Dialog
        open={pictureOpen}
        onClose={() => setPictureOpen(false)}
        maxWidth="sm"
        fullWidth
      >
        <EditProfileImageModal
          imageUrl={tutor.avatar}
          onClose={() => setPictureOpen(false)}
          onSetProfileInfo={(_, __, file) =>
            file &&
            update.mutate({
              id: tutor.id,
              userData: { tutor: { avatar: file } },
            })
          }
        />
      </Dialog>
    </section>
  );
};

export default MyProfile;
