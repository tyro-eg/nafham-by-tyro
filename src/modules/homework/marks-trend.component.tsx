import { FC } from 'react';
import { useTranslation } from 'react-i18next';
import {
  TrendingDownRounded,
  TrendingFlatRounded,
  TrendingUpRounded,
} from '@mui/icons-material';

import type { MarkPoint, MarksTrend } from '../../hooks/useAssignments';
import { formatDateTime, markBars, trendKey } from './homework.utils';

import './marks-trend.styles.scss';

const BAR_WIDTH = 10;
const GAP = 4;
const HEIGHT = 28;

const TREND_ICONS: Partial<Record<MarksTrend, typeof TrendingUpRounded>> = {
  up: TrendingUpRounded,
  down: TrendingDownRounded,
  steady: TrendingFlatRounded,
};

interface Props {
  marks: MarkPoint[];
  trend: MarksTrend | undefined;
  /** The child's name, when a parent sees several */
  name?: string;
  className?: string;
}

/**
 * Marks over time: a bar per marked homework (oldest first, as tall as its
 * percent) and whether they are going up, down or holding steady.
 */
const MarksTrendStrip: FC<Props> = ({ marks, trend, name, className }) => {
  const { t, i18n } = useTranslation();
  if (marks.length === 0) return null;

  const width = marks.length * (BAR_WIDTH + GAP) - GAP;
  const bars = markBars(
    marks.map((mark) => mark.percent),
    { width, height: HEIGHT, gap: GAP },
  );
  const key = trendKey(trend);
  const Icon = trend ? TREND_ICONS[trend] : undefined;

  return (
    <div className={`hw-trend ${className ?? ''}`}>
      {name && <span className="hw-trend__name">{name}</span>}
      <span className="hw-trend__label">{t('HOMEWORK.MARKS.LATEST')}</span>
      <svg
        className="hw-trend__chart"
        width={width}
        height={HEIGHT}
        viewBox={`0 0 ${width} ${HEIGHT}`}
        role="img"
        aria-label={t('HOMEWORK.MARKS.CHART', {
          marks: marks.map((mark) => `${mark.percent}%`).join(', '),
        })}
      >
        {bars.map((bar, i) => (
          <rect
            key={marks[i].slug}
            className={`hw-trend__bar${i === bars.length - 1 ? ' hw-trend__bar--last' : ''}`}
            x={bar.x}
            y={bar.y}
            width={bar.width}
            height={bar.height}
            rx={2}
          >
            <title>
              {`${marks[i].title}: ${marks[i].percent}% (${formatDateTime(marks[i].released_at, i18n.language)})`}
            </title>
          </rect>
        ))}
      </svg>
      <span className="hw-trend__last">{marks[marks.length - 1].percent}%</span>
      <span
        className={`hw-trend__trend hw-trend__trend--${trend ?? 'not_enough'}`}
      >
        {Icon && <Icon fontSize="small" aria-hidden="true" />}
        {t(`HOMEWORK.MARKS.${key}`)}
      </span>
    </div>
  );
};

export default MarksTrendStrip;
