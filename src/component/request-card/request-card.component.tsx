import { FC, ReactNode, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, Button, CircularProgress, TextField } from '@mui/material';
import {
  ArrowForwardRounded,
  CheckRounded,
  CloseRounded,
  EventBusyRounded,
  UndoRounded,
} from '@mui/icons-material';

import type { Outcome } from './settled';

import './request-card.styles.scss';

const REASON_LENGTH = 500;

const MARKS: Record<Outcome, ReactNode> = {
  accepted: <CheckRounded />,
  declined: <CloseRounded />,
  withdrawn: <UndoRounded />,
  lost: <EventBusyRounded />,
};

/** Opens and closes smoothly; closed, it can't be reached by keyboard */
const Fold: FC<{ open: boolean; children: ReactNode }> = ({
  open,
  children,
}) => (
  <div className={`rq-fold${open ? ' is-open' : ''}`}>
    <div>{children}</div>
  </div>
);

interface RequestCardProps {
  /** The date or the kind, on the start side */
  tile: ReactNode;
  tone?: 'sky' | 'sun';
  title: ReactNode;
  /** Chips beside the title: the status, on the calendar or not */
  chips?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  /** Just answered: the card shows `result` instead, then folds away */
  outcome?: Outcome;
  result?: string;
  leaving?: boolean;
  /** "Moved to Answered": opens it there */
  movedTo?: { label: string; onOpen: () => void };
  /** Answered a moment ago, seen in the answered list */
  fresh?: boolean;
  quiet?: boolean;
}

/** One request with its answers: a free trial, a move, new weekly times */
const RequestCard: FC<RequestCardProps> = ({
  tile,
  tone = 'sky',
  title,
  chips,
  children,
  footer,
  outcome,
  result,
  leaving = false,
  movedTo,
  fresh = false,
  quiet = false,
}) => (
  <li className={`rq-slot${leaving ? ' is-leaving' : ''}`}>
    <div className="rq-slot__in">
      <article
        className={`rq${outcome ? ` rq--${outcome}` : ''}${
          fresh ? ' rq--fresh' : ''
        }${quiet ? ' rq--quiet' : ''}`}
      >
        <Fold open={!outcome}>
          <div className="rq__open">
            <div className={`rq__tile rq__tile--${tone}`}>{tile}</div>
            <div className="rq__body">
              <div className="rq__top">
                <h2 className="rq__title">{title}</h2>
                {chips}
              </div>
              {children}
            </div>
            {footer && <div className="rq__footer">{footer}</div>}
          </div>
        </Fold>
        <Fold open={!!outcome}>
          <div className="rq__done" role="status">
            <span className="rq__mark" aria-hidden="true">
              {outcome && MARKS[outcome]}
            </span>
            <p>{result}</p>
            {movedTo && (
              <Button
                size="small"
                endIcon={<ArrowForwardRounded className="rq-flip" />}
                onClick={movedTo.onOpen}
              >
                {movedTo.label}
              </Button>
            )}
          </div>
        </Fold>
      </article>
    </div>
  </li>
);

interface AnswerBarProps {
  acceptLabel?: string;
  /** None: only Decline is left (too late to accept) */
  onAccept?: () => void;
  /** A time has to be picked first */
  acceptDisabled?: boolean;
  onDecline: (reason: string) => void;
  /** Which answer is on its way */
  sending: 'accept' | 'decline' | null;
  error?: string | null;
}

const Spinner = () => <CircularProgress size={16} color="inherit" />;

/** Accept and Decline; Decline opens a line for the reason first */
export const AnswerBar: FC<AnswerBarProps> = ({
  acceptLabel,
  onAccept,
  acceptDisabled = false,
  onDecline,
  sending,
  error,
}) => {
  const { t } = useTranslation();
  const [declining, setDeclining] = useState(false);
  const [reason, setReason] = useState('');
  const input = useRef<HTMLTextAreaElement>(null);
  const busy = sending !== null;

  useEffect(() => {
    if (declining) input.current?.focus({ preventScroll: true });
  }, [declining]);

  return (
    <div className="rq-answer">
      <Fold open={!!error}>
        <Alert severity="error">{error}</Alert>
      </Fold>
      <Fold open={!declining}>
        <div className="rq-answer__row">
          {onAccept && (
            <Button
              variant="contained"
              startIcon={sending === 'accept' ? <Spinner /> : <CheckRounded />}
              disabled={busy || acceptDisabled}
              onClick={onAccept}
            >
              {acceptLabel ?? t('TRIAL_OFFERS.ACCEPT')}
            </Button>
          )}
          <Button
            variant="outlined"
            color="inherit"
            disabled={busy}
            onClick={() => setDeclining(true)}
          >
            {t('TRIAL_OFFERS.DECLINE')}
          </Button>
        </div>
      </Fold>
      <Fold open={declining}>
        <div className="rq-answer__decline">
          <TextField
            size="small"
            fullWidth
            multiline
            maxRows={5}
            inputRef={input}
            label={t('TRIAL_OFFERS.REASON')}
            value={reason}
            disabled={busy}
            onChange={(event) => setReason(event.target.value)}
            slotProps={{ htmlInput: { maxLength: REASON_LENGTH, dir: 'auto' } }}
          />
          <div className="rq-answer__row">
            <Button
              variant="contained"
              color="error"
              startIcon={sending === 'decline' ? <Spinner /> : undefined}
              disabled={busy}
              onClick={() => onDecline(reason)}
            >
              {t('TRIAL_OFFERS.DECLINE_CONFIRM')}
            </Button>
            <Button
              variant="text"
              disabled={busy}
              onClick={() => setDeclining(false)}
            >
              {t('TRIAL_OFFERS.BACK')}
            </Button>
          </div>
        </div>
      </Fold>
    </div>
  );
};

export default RequestCard;
