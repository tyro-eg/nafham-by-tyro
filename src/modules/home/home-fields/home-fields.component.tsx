import { FC } from 'react';
import { useTranslation } from 'react-i18next';

import igcse from '../../../assets/images/newLanding/igcse.webp';
import ib from '../../../assets/images/newLanding/ib.webp';
import sat from '../../../assets/images/newLanding/sat.webp';

import './home-fields.styles.scss';

interface Curriculum {
  image?: string;
  flag?: FlagKind;
  label: string;
}

const CURRICULA: Curriculum[] = [
  { image: igcse, label: 'IGCSE' },
  { image: ib, label: 'IB Diploma' },
  { image: sat, label: 'SAT' },
  { flag: 'us', label: 'American System' },
  { flag: 'uk', label: 'British System' },
  { flag: 'ae', label: 'UAE National' },
  { flag: 'eg', label: 'Egyptian National' },
  { flag: 'sa', label: 'Saudi National' },
];

type FlagKind = 'us' | 'uk' | 'ae' | 'eg' | 'sa';

/**
 * The flags, drawn inline so they are sharp at any size (25 Nov 2026: the
 * UAE, Egypt and Saudi flags were 24 px pictures shown at 32, which looked
 * blurred). Simplified for a 32 px circle.
 */
const Flag: FC<{ kind: FlagKind; id: string }> = ({ kind, id }) => {
  const round = (body: JSX.Element) => (
    <svg viewBox="0 0 40 40" aria-hidden="true">
      <clipPath id={id}>
        <circle cx="20" cy="20" r="20" />
      </clipPath>
      <g clipPath={`url(#${id})`}>{body}</g>
    </svg>
  );
  if (kind === 'ae')
    return round(
      <>
        <rect width="40" height="13.4" fill="#00732f" />
        <rect y="13.3" width="40" height="13.4" fill="#fff" />
        <rect y="26.6" width="40" height="13.4" fill="#000" />
        <rect width="11" height="40" fill="#ff0000" />
      </>,
    );
  if (kind === 'eg')
    return round(
      <>
        <rect width="40" height="13.4" fill="#ce1126" />
        <rect y="13.3" width="40" height="13.4" fill="#fff" />
        <rect y="26.6" width="40" height="13.4" fill="#000" />
        <path
          d="M20 15.2 c-1 0-1.6 .8-1.6 1.7 0 .5.2.9.5 1.2 l-3.4-.6 1 1.7 2.4.6 v3.4 h2.2 v-3.4 l2.4-.6 1-1.7-3.4.6 c.3-.3.5-.7.5-1.2 0-.9-.6-1.7-1.6-1.7z"
          fill="#c09300"
        />
      </>,
    );
  if (kind === 'sa')
    return round(
      <>
        <rect width="40" height="40" fill="#006c35" />
        <path
          d="M10 16.5 q2.5-2.2 5 0 t5 0 5 0 5 0"
          fill="none"
          stroke="#fff"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
        <path d="M11 24.2 h17.5 l1.8 1-1.8 1 H11z" fill="#fff" />
      </>,
    );
  return kind === 'us' ? (
    <svg viewBox="0 0 40 40" aria-hidden="true">
      <clipPath id={id}>
        <circle cx="20" cy="20" r="20" />
      </clipPath>
      <g clipPath={`url(#${id})`}>
        <rect width="40" height="40" fill="#fff" />
        {[0, 2, 4, 6, 8, 10, 12].map((i) => (
          <rect
            key={i}
            y={i * (40 / 13)}
            width="40"
            height={40 / 13}
            fill="#b22234"
          />
        ))}
        <rect width="18" height="21.5" fill="#3c3b6e" />
      </g>
    </svg>
  ) : (
    <svg viewBox="0 0 40 40" aria-hidden="true">
      <clipPath id={id}>
        <circle cx="20" cy="20" r="20" />
      </clipPath>
      <g clipPath={`url(#${id})`}>
        <rect width="40" height="40" fill="#012169" />
        <path d="M0 0 L40 40 M40 0 L0 40" stroke="#fff" strokeWidth="7" />
        <path d="M0 0 L40 40 M40 0 L0 40" stroke="#c8102e" strokeWidth="2.5" />
        <path d="M20 0 V40 M0 20 H40" stroke="#fff" strokeWidth="11" />
        <path d="M20 0 V40 M0 20 H40" stroke="#c8102e" strokeWidth="6" />
      </g>
    </svg>
  );
};

/** The curricula as a slow strip: the list is doubled so the loop is seamless */
const HomeFields: FC = () => {
  const { t } = useTranslation();
  const strip = [...CURRICULA, ...CURRICULA];

  return (
    <section className="landing__curricula">
      <div className="ds-container">
        <div className="home-heading">
          <p className="ds-eyebrow">{t('LANDING.BLOCK2.TITLE')}</p>
          <h2 className="section-title">{t('LANDING.CURRICULA.TITLE')}</h2>
          <p className="section-subtitle">{t('LANDING.CURRICULA.SUBTITLE')}</p>
        </div>
      </div>

      <div className="marquee" aria-label={t('LANDING.CURRICULA.TITLE')}>
        <ul className="marquee__track">
          {strip.map((curriculum, index) => (
            <li
              key={`${curriculum.label}-${index}`}
              className="marquee__pill"
              aria-hidden={index >= CURRICULA.length}
            >
              <span className="marquee__logo">
                {curriculum.image ? (
                  <img src={curriculum.image} alt="" loading="lazy" />
                ) : (
                  curriculum.flag && (
                    <Flag
                      kind={curriculum.flag}
                      id={`flag-${curriculum.flag}-${index}`}
                    />
                  )
                )}
              </span>
              {curriculum.label}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
};

export default HomeFields;
