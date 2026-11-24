import { FC } from 'react';
import { useTranslation } from 'react-i18next';
import { CheckRounded, EditNoteRounded } from '@mui/icons-material';

import tutorPhoto from '../../../assets/images/newLanding/hero-videocall.webp';
import studentPhoto from '../../../assets/images/newLanding/hero-student1.webp';

import './home-study-scene.styles.scss';

/**
 * The hero's picture (24 Nov 2026): studying with Nafham, shown as a live
 * session. The tutor on the call in a white frame, the student in the
 * corner, and three small cards for what a family gets around a session:
 * the tutor's note, where they are in their hours, and the homework set.
 * Both photos are the site's own.
 */
const HomeStudyScene: FC = () => {
  const { t } = useTranslation();
  const k = 'LANDING.HERO.SCENE';

  return (
    <div className="study-scene">
      <span className="study-scene__blob study-scene__blob--a" aria-hidden />
      <span className="study-scene__blob study-scene__blob--b" aria-hidden />
      <div className="study-scene__call">
        <img src={tutorPhoto} alt={t(`${k}.ALT_TUTOR`)} />
        <span className="study-scene__live">
          <i aria-hidden="true" />
          {t(`${k}.LIVE`)}
        </span>
        <span className="study-scene__name">
          <b>{t(`${k}.TUTOR`)}</b>
          {t(`${k}.TUTOR_SUB`)}
        </span>
      </div>
      <div className="study-scene__me">
        <img src={studentPhoto} alt={t(`${k}.ALT_STUDENT`)} />
        <span>{t(`${k}.CHILD`)}</span>
      </div>
      <div className="study-scene__chip study-scene__chip--note">
        <em aria-hidden="true">
          <CheckRounded />
        </em>
        <span>
          {t(`${k}.NOTE`)}
          <small>{t(`${k}.NOTE_SUB`)}</small>
        </span>
      </div>
      <div className="study-scene__chip study-scene__chip--hours">
        <em aria-hidden="true">7</em>
        <span>
          {t(`${k}.HOUR`)}
          <span className="study-scene__bar" aria-hidden="true">
            <i />
          </span>
        </span>
      </div>
      <div className="study-scene__chip study-scene__chip--homework">
        <em aria-hidden="true">
          <EditNoteRounded />
        </em>
        <span>
          {t(`${k}.HOMEWORK`)}
          <small>{t(`${k}.HOMEWORK_SUB`)}</small>
        </span>
      </div>
    </div>
  );
};

export default HomeStudyScene;
