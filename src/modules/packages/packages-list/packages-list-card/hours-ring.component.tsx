import { FC } from 'react';

/** Hours left as a ring, with the figure in the middle */
const HoursRing: FC<{ value: number; label: string }> = ({ value, label }) => {
  const radius = 26;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.min(1, Math.max(0, value));
  return (
    <span className="pk-ring" aria-hidden="true">
      <svg viewBox="0 0 64 64">
        <circle className="pk-ring__track" cx="32" cy="32" r={radius} />
        <circle
          className="pk-ring__value"
          cx="32"
          cy="32"
          r={radius}
          strokeDasharray={circumference}
          strokeDashoffset={circumference * (1 - clamped)}
        />
      </svg>
      <span className="pk-ring__label">{label}</span>
    </span>
  );
};

export default HoursRing;
