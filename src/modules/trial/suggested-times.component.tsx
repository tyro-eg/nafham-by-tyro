import { FC, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, Button } from '@mui/material';

import { useMoveTrialRequest, type TrialRequest } from '../../hooks/useTrial';
import { bookingErrorMessage } from '../../hooks/useSessions';
import { formatSlot } from './trial.types';

import './suggested-times.styles.scss';

/**
 * When nobody could take a trial: the nearest times an instructor is free.
 * Choosing one asks first, then sends the same request for that time;
 * nothing is booked until an instructor confirms it.
 */
const SuggestedTimes: FC<{
  request: TrialRequest;
  onMoved?: (request: TrialRequest) => void;
}> = ({ request, onMoved }) => {
  const { t, i18n } = useTranslation();
  const locale = `${i18n.language}-u-nu-latn`;
  const move = useMoveTrialRequest();
  const [chosen, setChosen] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const times = request.suggested_times ?? [];
  if (request.status !== 'unmatched' || times.length === 0) return null;

  const ask = async () => {
    if (!chosen) return;
    setError(null);
    try {
      // On its own line: `onMoved?.(await …)` sends nothing without onMoved
      const moved = await move.mutateAsync({ request, startTime: chosen });
      onMoved?.(moved);
    } catch (err) {
      setError(bookingErrorMessage(err, t('TRIAL.SUGGESTED.ERROR')));
      setChosen(null);
    }
  };

  return (
    <div className="trial-times">
      <p className="trial-times__title">{t('TRIAL.SUGGESTED.TITLE')}</p>
      {chosen ? (
        <div className="trial-times__row">
          <Button
            size="small"
            variant="contained"
            disabled={move.isPending}
            onClick={ask}
          >
            {t('TRIAL.SUGGESTED.ASK', { time: formatSlot(chosen, locale) })}
          </Button>
          <Button
            size="small"
            variant="text"
            disabled={move.isPending}
            onClick={() => setChosen(null)}
          >
            {t('TRIAL.SUGGESTED.BACK')}
          </Button>
        </div>
      ) : (
        <div className="trial-times__row">
          {times.map((time) => (
            <Button
              key={time}
              size="small"
              variant="outlined"
              onClick={() => setChosen(time)}
            >
              {formatSlot(time, locale)}
            </Button>
          ))}
        </div>
      )}
      {error && <Alert severity="error">{error}</Alert>}
    </div>
  );
};

export default SuggestedTimes;
