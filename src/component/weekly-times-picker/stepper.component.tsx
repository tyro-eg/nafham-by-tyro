import { FC, type ReactNode } from 'react';
import { IconButton } from '@mui/material';
import { AddRounded, RemoveRounded } from '@mui/icons-material';

import type { TutorOpening } from '../../modules/buy/pick-times';

import './picked-lengths.styles.scss';

interface Step {
  label: string;
  /** The times after the press; null greys the button */
  next: TutorOpening[] | null;
  /** Said on a greyed button */
  why?: string;
}

interface StepperProps {
  shorter: Step;
  longer: Step;
  onChange: (picked: TutorOpening[]) => void;
  /** The length, between the buttons */
  children: ReactNode;
}

/** Minus and plus for a lesson's length, or for every lesson's */
const Stepper: FC<StepperProps> = ({ shorter, longer, onChange, children }) => {
  const button = ({ label, next, why }: Step, icon: ReactNode) => (
    <span title={next ? undefined : why}>
      <IconButton
        size="small"
        aria-label={label}
        disabled={!next}
        onClick={() => next && onChange(next)}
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
