import { FC, useId } from 'react';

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
/** Bolder (24 Nov 2026): the outline is thickened by this much on every side */
const BOLD = 15;

/** How deep the side is, in how many layers, and whether it casts a shadow */
const FINISH = {
  sm: { depth: 46, layers: 16, from: '#14799f', to: '#2baedc', ground: 0 },
  md: { depth: 86, layers: 32, from: '#0f6f95', to: '#27a9d8', ground: 0 },
  lg: { depth: 86, layers: 32, from: '#0f6f95', to: '#27a9d8', ground: 0.26 },
} as const;

const mix = (from: string, to: string, t: number) =>
  `#${[1, 3, 5]
    .map((i) =>
      Math.round(
        parseInt(from.slice(i, i + 2), 16) * (1 - t) +
          parseInt(to.slice(i, i + 2), 16) * t,
      )
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')}`;

/**
 * The Nafham logo in 3D (24 Nov 2026): the logo's own shape, baby blue on
 * white, in the "glossy bubble" finish. The top face is rounded and lit from
 * the top left; the side is the same shape stacked in deeper blues; the big
 * size casts a soft shadow on the ground. A vector, so it is sharp at any
 * size. The same logo in both languages.
 */
const NafhamMark: FC<NafhamMarkProps> = ({
  size = 'md',
  tile = false,
  nameOnly = false,
  className,
}) => {
  const id = useId().replace(/:/g, '');
  const { depth, layers, from, to, ground } = FINISH[size];
  const step = depth / layers;
  // The name alone sits in its own box, cropped to it (outline units / 10)
  const box = nameOnly
    ? `50 5 2320 ${988 + depth + 12}`
    : `-40 -40 ${WIDTH + 80} ${HEIGHT + 2.9 * depth + (ground ? 170 : 70)}`;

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
        <defs>
          <symbol
            id={`${id}-shape`}
            viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
            overflow="visible"
          >
            <g transform={`translate(0,${HEIGHT}) scale(0.1,-0.1)`}>
              <path
                fillRule="evenodd"
                strokeWidth={BOLD * 20}
                strokeLinejoin="round"
                d={NAFHAM_NAME_PATH}
              />
            </g>
          </symbol>
          <linearGradient id={`${id}-top`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#a6eaff" />
            <stop offset=".45" stopColor="#45caf3" />
            <stop offset="1" stopColor="#22addb" />
          </linearGradient>
          {/* Rounds and lights the top face: shade from a soft bump map, then a bright highlight */}
          <filter
            id={`${id}-gloss`}
            x="-5%"
            y="-10%"
            width="110%"
            height="125%"
          >
            <feGaussianBlur in="SourceAlpha" stdDeviation="13" result="b" />
            <feSpecularLighting
              in="b"
              surfaceScale="14"
              specularConstant="1.15"
              specularExponent="34"
              lightingColor="#ffffff"
              result="s"
            >
              <feDistantLight azimuth="235" elevation="50" />
            </feSpecularLighting>
            <feComposite in="s" in2="SourceAlpha" operator="in" result="si" />
            <feDiffuseLighting
              in="b"
              surfaceScale="8"
              diffuseConstant="1.05"
              lightingColor="#ffffff"
              result="df"
            >
              <feDistantLight azimuth="235" elevation="60" />
            </feDiffuseLighting>
            <feComposite in="df" in2="SourceAlpha" operator="in" result="dfi" />
            <feBlend
              in="SourceGraphic"
              in2="dfi"
              mode="multiply"
              result="lit"
            />
            <feComposite
              in="lit"
              in2="si"
              operator="arithmetic"
              k2="1"
              k3="1"
            />
          </filter>
          <filter
            id={`${id}-ground`}
            x="-20%"
            y="-200%"
            width="140%"
            height="500%"
          >
            <feGaussianBlur stdDeviation="38" />
          </filter>
        </defs>
        {ground > 0 && (
          <ellipse
            cx={WIDTH / 2}
            cy={HEIGHT + depth + 70}
            rx="980"
            ry="46"
            fill="#1f96c4"
            opacity={ground}
            filter={`url(#${id}-ground)`}
          />
        )}
        {Array.from({ length: layers }, (_, i) => (
          <use
            key={i}
            href={`#${id}-shape`}
            y={((layers - i) * step).toFixed(1)}
            fill={mix(from, to, i / (layers - 1))}
            stroke={mix(from, to, i / (layers - 1))}
          />
        ))}
        <use
          href={`#${id}-shape`}
          fill={`url(#${id}-top)`}
          stroke={`url(#${id}-top)`}
          filter={`url(#${id}-gloss)`}
        />
        {/* "by Tyro" is small: flat and fine, so its letters stay apart and readable */}
        {!nameOnly && (
          // Just below the name's 3D side, so the side never covers it
          <g transform={`translate(0,${HEIGHT + depth * 1.9}) scale(0.1,-0.1)`}>
            <path fillRule="evenodd" fill="#1784b3" d={NAFHAM_BY_PATH} />
          </g>
        )}
      </svg>
    </span>
  );
};

export default NafhamMark;
