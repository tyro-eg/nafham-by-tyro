import { FC } from 'react';

import { NAFHAM_BY_PATH, NAFHAM_NAME_PATH } from './nafham-logo-path';
import './nafham-mark.styles.scss';

interface NafhamMarkProps {
  /** How tall the logo is: the top bar, a panel, or a big moment */
  size?: 'sm' | 'md' | 'lg';
  /** On a coloured panel: its own white tile, so the logo stays on white */
  tile?: boolean;
  /**
   * The name alone, without "by Tyro" (25 Nov 2026): in the top bar "by
   * Tyro" is too small to read, so the name gets the room instead.
   */
  nameOnly?: boolean;
  className?: string;
}

const WIDTH = 2368;
const HEIGHT = 1216;
/** A touch bolder than the outline as drawn, so it reads at small sizes */
const BOLD = 15;
/** The gap between the name and "by Tyro" */
const BY_DROP = 40;

/**
 * The Nafham logo, flat (7 Dec 2026): the logo's own shape in one baby
 * blue, no depth, gloss or shadow (it was 3D from 24 Nov). A vector, so it
 * is sharp at any size. The same logo in both languages.
 */
const NafhamMark: FC<NafhamMarkProps> = ({
  size = 'md',
  tile = false,
  nameOnly = false,
  className,
}) => {
  // The name alone sits in its own box, cropped to it (outline units / 10)
  const box = nameOnly
    ? '50 5 2320 1000'
    : `-20 -20 ${WIDTH + 40} ${HEIGHT + BY_DROP + 40}`;

  return (
    <span
      className={`nafham-mark nafham-mark--${size}${tile ? ' nafham-mark--tile' : ''}${nameOnly ? ' nafham-mark--name' : ''} ${className ?? ''}`}
      role="img"
      aria-label={nameOnly ? 'Nafham' : 'Nafham by Tyro'}
    >
      <svg
        viewBox={box}
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        focusable="false"
      >
        <g transform={`translate(0,${HEIGHT}) scale(0.1,-0.1)`}>
          <path
            className="nafham-mark__name"
            fillRule="evenodd"
            strokeWidth={BOLD * 20}
            strokeLinejoin="round"
            d={NAFHAM_NAME_PATH}
          />
        </g>
        {!nameOnly && (
          <g transform={`translate(0,${HEIGHT + BY_DROP}) scale(0.1,-0.1)`}>
            <path
              className="nafham-mark__by"
              fillRule="evenodd"
              d={NAFHAM_BY_PATH}
            />
          </g>
        )}
      </svg>
    </span>
  );
};

export default NafhamMark;
