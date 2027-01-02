import { FC, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  TextField,
} from '@mui/material';
import { CheckRounded } from '@mui/icons-material';

import { clockZone } from '../../lib/clock';
import { zoneOffset } from '../../lib/clock-names';
import { clockChoices, searchChoices } from './clock-choices';

interface ClockDialogProps {
  busy: boolean;
  failed: boolean;
  onPick: (zone: string) => void;
  onClose: () => void;
}

/** Every country, with the time there now, the ones most families are in first */
const ClockDialog: FC<ClockDialogProps> = ({
  busy,
  failed,
  onPick,
  onClose,
}) => {
  const { t, i18n } = useTranslation();
  const language = i18n.language;
  const [text, setText] = useState('');
  const choices = useMemo(() => clockChoices(language), [language]);
  const shown = searchChoices(choices, text);
  const current = clockZone();
  const now = new Date();
  const timeIn = (timeZone: string) =>
    now.toLocaleTimeString(`${language}-u-nu-latn`, {
      hour: 'numeric',
      minute: '2-digit',
      timeZone,
    });

  return (
    <Dialog
      open
      fullWidth
      maxWidth="xs"
      onClose={onClose}
      className="clock-dialog"
    >
      <DialogTitle>{t('CLOCK.DIALOG.TITLE')}</DialogTitle>
      <DialogContent>
        <p className="clock-dialog__text">{t('CLOCK.DIALOG.TEXT')}</p>
        <TextField
          fullWidth
          autoFocus
          size="small"
          label={t('CLOCK.DIALOG.SEARCH')}
          value={text}
          onChange={(event) => setText(event.target.value)}
        />
        {failed && <Alert severity="error">{t('CLOCK.ERROR')}</Alert>}
        <ul className="clock-dialog__list">
          {shown.map((choice) => (
            <li key={choice.zone}>
              <button
                type="button"
                disabled={busy}
                aria-current={choice.zone === current || undefined}
                onClick={() => onPick(choice.zone)}
              >
                <span className="clock-dialog__name">
                  {choice.name}
                  {choice.zone === current && <CheckRounded />}
                </span>
                <span className="clock-dialog__time">
                  {timeIn(choice.zone)}
                  <small dir="ltr">{zoneOffset(choice.zone, now)}</small>
                </span>
              </button>
            </li>
          ))}
        </ul>
        {shown.length === 0 && (
          <p className="clock-dialog__text">{t('CLOCK.DIALOG.NONE')}</p>
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>{t('CLOCK.DIALOG.CLOSE')}</Button>
      </DialogActions>
    </Dialog>
  );
};

export default ClockDialog;
