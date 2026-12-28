import type { ReactNode } from 'react';
import { IconButton } from '@mui/material';
import { AddRounded, RemoveRounded } from '@mui/icons-material';

import './picked-lengths.styles.scss';

interface Step<T> {
  label: string;
  /** What it is after the press; null greys the button */
  next: T | null;
  /** Said on a greyed button */
  why?: string;
}

interface StepperProps<T> {
  shorter: Step<T>;
  longer: Step<T>;
  onChange: (next: T) => void;
  /** The length, between the buttons */
  children: ReactNode;
}

/** Minus and plus for a lesson's length, or for every lesson's */
const Stepper = <T,>({
  shorter,
  longer,
  onChange,
  children,
}: StepperProps<T>) => {
  const button = ({ label, next, why }: Step<T>, icon: ReactNode) => (
    <span title={next === null ? why : undefined}>
      <IconButton
        size="small"
        aria-label={label}
        disabled={next === null}
        onClick={() => next !== null && onChange(next)}
      >
        {icon}
      </IconButton>
    </span>
  );
  return (
    <span className="picked-lengths__stepper">
      {button(shorter, <RemoveRounded fontSize="small" />)}
      <span className="picked-lengths__length" aria-live="polite">
        {children}
      </span>
      {button(longer, <AddRounded fontSize="small" />)}
    </span>
  );
};

export default Stepper;
