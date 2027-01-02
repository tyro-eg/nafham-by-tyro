import { FC, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, Collapse, IconButton, Tooltip } from '@mui/material';
import {
  ExpandMoreRounded,
  PlayArrowRounded,
  VolumeOffRounded,
  VolumeUpRounded,
} from '@mui/icons-material';

import { inStaffView } from '../../lib/staff-view';
import { useAppSelector } from '../../redux/store';
import { selectCurrentUser } from '../../redux/user/user.selectors';
import { turnOnPopUps, usePopUps } from './pop-ups';
import { preview, setSounds, soundsAreOn } from './sounds';
import { voicesFor } from './voices';

const Sounds: FC<{ isTutor: boolean }> = ({ isTutor }) => {
  const { t } = useTranslation();
  const [on, setOn] = useState(soundsAreOn);
  const [listed, setListed] = useState(false);
  const flip = () => {
    setSounds(!on);
    setOn(!on);
  };
  const action = on
    ? t('NOTIFICATIONS.SOUNDS.TURN_OFF')
    : t('NOTIFICATIONS.SOUNDS.TURN_ON');

  return (
    <div className="notice-foot__part">
      <div className="notice-foot__row">
        <Tooltip title={action}>
          <IconButton
            size="small"
            onClick={flip}
            aria-label={action}
            color={on ? 'primary' : 'default'}
          >
            {on ? <VolumeUpRounded /> : <VolumeOffRounded />}
          </IconButton>
        </Tooltip>
        <button
          type="button"
          className="notice-foot__toggle"
          aria-expanded={listed}
          onClick={() => setListed(!listed)}
        >
          {on ? t('NOTIFICATIONS.SOUNDS.ON') : t('NOTIFICATIONS.SOUNDS.OFF')}
          <ExpandMoreRounded aria-hidden="true" />
        </button>
      </div>
      <Collapse in={listed} unmountOnExit>
        <ul className="notice-foot__voices">
          {voicesFor(isTutor).map((voice) => (
            <li key={voice}>
              <button type="button" onClick={() => preview(voice)}>
                <PlayArrowRounded aria-hidden="true" />
                {t([
                  `NOTIFICATIONS.SOUNDS.${isTutor ? 'TUTOR' : 'FAMILY'}.${voice}`,
                  `NOTIFICATIONS.SOUNDS.VOICE.${voice}`,
                ])}
              </button>
            </li>
          ))}
        </ul>
      </Collapse>
    </div>
  );
};

const PopUps: FC = () => {
  const { t } = useTranslation();
  const state = usePopUps();
  if (state === 'granted') return null;
  return (
    <div className="notice-foot__part notice-foot__pop-ups">
      <span>{t(`NOTIFICATIONS.POP_UPS.${state}`)}</span>
      {state === 'default' && (
        <Button
          size="small"
          onClick={() =>
            void turnOnPopUps(
              t('NOTIFICATIONS.POP_UPS.FIRST_TITLE'),
              t('NOTIFICATIONS.POP_UPS.FIRST_BODY'),
            )
          }
        >
          {t('NOTIFICATIONS.POP_UPS.TURN_ON')}
        </Button>
      )}
    </div>
  );
};

/** The foot of the bell: sounds on or off, what each one means, and pop-ups */
const SoundsAndPopUps: FC = () => {
  const isTutor = useAppSelector(selectCurrentUser)?.type === 'Tutor';
  // Our team looking at someone's account hears nothing
  if (inStaffView()) return null;

  return (
    <footer className="notice-foot">
      <Sounds isTutor={isTutor} />
      <PopUps />
    </footer>
  );
};

export default SoundsAndPopUps;
