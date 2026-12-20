import { FC, ReactNode, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, TextField } from '@mui/material';

import { bookingErrorList } from '../../hooks/useSessions';
import { sendOnce } from './lesson-feedback.utils';

/** A text box with its label and a used/max counter (the error instead, when
 * there is one) */
export const CountedText: FC<{
  id: string;
  label: ReactNode;
  optional?: boolean;
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  max: number;
  rows: number;
  error?: string;
}> = ({
  id,
  label,
  optional = false,
  value,
  onChange,
  placeholder,
  max,
  rows,
  error,
}) => {
  const { t } = useTranslation();
  return (
    <div className="trial-fb__field">
      <label className="trial-fb__label" htmlFor={id}>
        {label}
        {optional && (
          <>
            {' '}
            <span className="trial-fb__optional">
              {t('LESSON_FEEDBACK.FORM.OPTIONAL')}
            </span>
          </>
        )}
      </label>
      <TextField
        id={id}
        multiline
        minRows={rows}
        fullWidth
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        error={!!error}
        helperText={
          error ?? t('LESSON_FEEDBACK.FORM.COUNT', { used: value.length, max })
        }
        inputProps={{ maxLength: max, dir: 'auto' }}
      />
    </div>
  );
};

/** The server's reasons for refusing, as it states them */
export const ServerErrors: FC<{ errors: string[] }> = ({ errors }) =>
  errors.length > 0 ? (
    <Alert severity="error">
      {errors.map((message) => (
        <div key={message}>{message}</div>
      ))}
    </Alert>
  ) : null;

/**
 * Sends a form one request at a time (a double-clicked Send is one PUT) and
 * keeps the server's reasons when it refuses, else `failed`.
 */
export const useSendOnce = (failed: string) => {
  const busy = useRef(false);
  const [errors, setErrors] = useState<string[]>([]);
  const send = (request: () => Promise<void>) =>
    sendOnce(busy, async () => {
      setErrors([]);
      try {
        await request();
      } catch (error) {
        const list = bookingErrorList(error);
        setErrors(list.length ? list : [failed]);
      }
    });
  return { send, errors };
};
