import { FC, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@mui/material';

import {
  childHeaders,
  isCurrentPause,
  useCancelFreeze,
  useEndFreeze,
  type PackageFreeze,
} from '../../hooks/useFreezes';
import { changeErrorMessage } from '../../hooks/useSessionChanges';
import { formatInstant } from '../../lib/format-instant';
import { useAppSelector } from '../../redux/store';
import { selectCurrentUser } from '../../redux/user/user.selectors';

import './pause-status.styles.scss';

interface PauseActionsProps {
  pause: Pick<PackageFreeze, 'id' | 'status'> & { lent_times?: string[] };
  /** The package's student: a parent acts for them */
  studentId: number | undefined;
  onStopped?: (pause: PackageFreeze) => void;
}

/**
 * The family calls off a pause that has not started, or comes back early
 * from one that runs. Times inside it given to another student meanwhile
 * stay theirs, which is said before coming back.
 */
const PauseActions: FC<PauseActionsProps> = ({
  pause,
  studentId,
  onStopped,
}) => {
  const { t, i18n } = useTranslation();
  const locale = `${i18n.language}-u-nu-latn`;
  const viewer = useAppSelector(selectCurrentUser);
  const end = useEndFreeze();
  const cancel = useCancelFreeze();
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const lent = pause.lent_times ?? [];
  // Also once done, until the list has read it again
  const sending = [end, cancel].some((m) => m.isPending || m.isSuccess);

  if (viewer?.type !== 'Parent' && viewer?.type !== 'Student') return null;
  if (!isCurrentPause(pause)) return null;

  const stop = async () => {
    setError(null);
    try {
      const { mutateAsync } = pause.status === 'active' ? end : cancel;
      const stopped = await mutateAsync({
        freezeId: pause.id,
        headers: childHeaders(viewer.type, studentId),
      });
      onStopped?.(stopped);
    } catch (err) {
      setError(changeErrorMessage(err, t('SESSION_CHANGES.FREEZE.ERROR')));
    }
  };

  return (
    <div className="pause-actions">
      {confirming && pause.status === 'active' ? (
        <div className="pause-actions__confirm" role="alert">
          <span>
            {t('SESSION_CHANGES.FREEZE.END_EARLY_LENT', {
              count: lent.length,
              times: lent
                .map((time) => formatInstant(time, locale))
                .join(' · '),
            })}
          </span>
          <span className="pause-actions__buttons">
            <Button
              size="small"
              variant="contained"
              disabled={sending}
              onClick={stop}
            >
              {t('SESSION_CHANGES.FREEZE.END_EARLY_CONFIRM')}
            </Button>
            <Button
              size="small"
              variant="text"
              onClick={() => setConfirming(false)}
            >
              {t('SESSION_CHANGES.FREEZE.END_EARLY_KEEP')}
            </Button>
          </span>
        </div>
      ) : (
        <Button
          size="small"
          variant="text"
          disabled={sending}
          onClick={() =>
            pause.status === 'active' && lent.length
              ? setConfirming(true)
              : stop()
          }
        >
          {t(
            pause.status === 'active'
              ? 'SESSION_CHANGES.FREEZE.END_EARLY'
              : 'SESSION_CHANGES.FREEZE.CALL_OFF',
          )}
        </Button>
      )}
      {error && <p className="pause-actions__error">{error}</p>}
    </div>
  );
};

export default PauseActions;
