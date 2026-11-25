import { FC, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';

import { useRtlClass } from '../../assets/utils/utils';
import { trackFunnel } from '../../lib/funnel';

import HomeIntro from './home-intro/home-intro.component';
import HomeWeekDemo from './home-intro/home-week-demo.component';
import HomeFeatures from './home-features/home-features.component';
import HomeStatistics from './home-statistics/home-statistics.component';
import HomeFields from './home-fields/home-fields.component';
import HomeHowItWork from './home-how-it-work/home-how-it-work.component';
import HomeWhyUs from './why-us/why-us.component';
import HomeInstructors from './home-instructors/home-instructors.component';
import HomeTestimonial from './home-testimonial/home-testimonial.component';
import HomeReadyForLearning from './home-ready-for-learning/home-ready-for-learning.component';

import './index.scss';

/**
 * The marketing landing page: a light, editorial layout. Every section
 * reads top-down (hero, proof, curricula, how it works, why us, tutors,
 * testimonials, call to action) and shares the heading styles in index.scss.
 * Every "free trial" call to action leads into the booking wizard.
 */
const Home: FC = () => {
  const { t } = useTranslation();
  const rtlClass = useRtlClass();
  const navigate = useNavigate();
  const openFreeTrial = () => navigate('/trial');

  useEffect(() => {
    trackFunnel('landing_viewed');
  }, []);

  return (
    <div className={`home ${rtlClass}`}>
      <HomeIntro openFreeTrail={openFreeTrial} />
      <HomeFeatures />
      <HomeStatistics />
      <HomeFields />
      <HomeHowItWork />
      {/* The sample week, from the hero (24 Nov 2026): the hero shows a live session now */}
      <section className="home-week">
        <div className="ds-container">
          <div className="home-heading">
            <p className="ds-eyebrow">{t('LANDING.WEEK_SECTION.EYEBROW')}</p>
            <h2 className="section-title">{t('LANDING.WEEK_SECTION.TITLE')}</h2>
            <p className="section-subtitle">
              {t('LANDING.WEEK_SECTION.SUBTITLE')}
            </p>
          </div>
          <HomeWeekDemo />
        </div>
      </section>
      <HomeWhyUs />
      <HomeInstructors />
      <HomeTestimonial />
      <HomeReadyForLearning openFreeTrail={openFreeTrial} />
    </div>
  );
};

export default Home;
