import { FC, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, Button } from '@mui/material';
import { HelpOutlineRounded, ScheduleRounded } from '@mui/icons-material';

import { useChangeClock, useClock } from '../../hooks/useClock';
import { clockZone } from '../../lib/clock';
import { clockLabel, zonePlace } from '../../lib/clock-names';
import ClockDialog from './clock-dialog.component';

import { useAppSelector } from '../../redux/store';
import { selectCurrentUser } from '../../redux/user/user.selectors';
import './clock-note.styles.scss';

interface ClockNoteProps {
  /** A single line, for pages where the times are not being picked */
  line?: boolean;
  /** Without "Change country": in a window that is being filled in */
  fixed?: boolean;
}

/**
 * Whose time the lesson times on this screen are in, and the way to change
 * it. When the account says no country, or the device is in another one, it
 * asks first; until they answer, times stay on the device's clock.
 */
const ClockNote: FC<ClockNoteProps> = ({ line = false, fixed = false }) => {
  const { t, i18n } = useTranslation();
  const { ask } = useClock();
  const tutor = useAppSelector(selectCurrentUser)?.type === 'Tutor';
  const change = useChangeClock();
  const [open, setOpen] = useState(false);
  const language = i18n.language;
  const label = clockLabel(language);

  const pick = (zone: string) =>
    change.mutate(zone, { onSuccess: () => setOpen(false) });

  // A tutor's times follow their device
  const link = !fixed && !tutor && (
    <button
      type="button"
      className="clock-note__change"
      onClick={() => setOpen(true)}
    >
      {t('CLOCK.CHANGE')}
    </button>
  );
  const dialog = open && (
    <ClockDialog
      busy={change.isPending}
      failed={change.isError}
      onPick={pick}
      onClose={() => setOpen(false)}
    />
  );

  if (ask && !fixed) {
    return (
      <section
        className={`clock-note clock-note--ask${line ? ' clock-note--above' : ''}`}
      >
        <HelpOutlineRounded className="clock-note__icon" aria-hidden />
        <div className="clock-note__body">
          <p className="clock-note__title">{t('CLOCK.ASK.TITLE')}</p>
          <p className="clock-note__text">
            {ask.account
              ? t('CLOCK.ASK.DIFFERENT', {
                  account: zonePlace(ask.account, language),
                  device: zonePlace(ask.device, language),
                })
              : t('CLOCK.ASK.MISSING', {
                  device: zonePlace(ask.device, language),
                })}
          </p>
          <div className="clock-note__answers">
            {[ask.account, ask.device].map(
              (zone) =>
                zone && (
                  <Button
                    key={zone}
                    size="small"
                    variant="outlined"
                    disabled={change.isPending}
                    onClick={() => pick(zone)}
                  >
                    {clockLabel(language, zone)}
                  </Button>
                ),
            )}
            <button
              type="button"
              className="clock-note__change"
              onClick={() => setOpen(true)}
            >
              {t('CLOCK.ASK.OTHER')}
            </button>
          </div>
          {change.isError && !open && (
            <Alert severity="error">{t('CLOCK.ERROR')}</Alert>
          )}
          <p className="clock-note__now">{t('CLOCK.ALL', { time: label })}</p>
        </div>
        {dialog}
      </section>
    );
  }

  if (line) {
    return (
      <p className="clock-note clock-note--line clock-note--above">
        <ScheduleRounded className="clock-note__icon" aria-hidden />
        <span>{t('CLOCK.ALL', { time: label })}</span>
        {link}
        {dialog}
      </p>
    );
  }

  return (
    <section className="clock-note">
      <ScheduleRounded className="clock-note__icon" aria-hidden />
      <div className="clock-note__body">
        <p className="clock-note__title">{t('CLOCK.ALL', { time: label })}</p>
        <p className="clock-note__text">
          {t('CLOCK.YOURS', { place: zonePlace(clockZone(), language) })}
        </p>
      </div>
      {link}
      {dialog}
    </section>
  );
};

export default ClockNote;
