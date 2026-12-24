import { FC } from 'react';
import { useTranslation } from 'react-i18next';
import { EventBusyRounded } from '@mui/icons-material';

import type { BusyTime } from '../../../hooks/useTrial';
import { busyAt, formatTime } from '../trial.types';

interface BusyNoteProps {
  /** The start times on offer, ISO */
  times: string[];
  busy?: BusyTime[];
}

/** Why some of the times shown are switched off: the student's own lessons then */
const BusyNote: FC<BusyNoteProps> = ({ times, busy }) => {
  const { t, i18n } = useTranslation();
  const locale = `${i18n.language}-u-nu-latn`;
  const lessons = new Set(
    times
      .map((time) => busyAt(time, busy))
      .filter((lesson): lesson is BusyTime => !!lesson),
  );
  if (!lessons.size) return null;

  return (
    <ul className="trial__busy">
      {Array.from(lessons).map((lesson) => (
        <li key={lesson.start_time}>
          <EventBusyRounded />
          {t('TRIAL.BUSY', {
            label: lesson.label,
            from: formatTime(lesson.start_time, locale),
            to: formatTime(lesson.end_time, locale),
          })}
        </li>
      ))}
    </ul>
  );
};

export default BusyNote;
