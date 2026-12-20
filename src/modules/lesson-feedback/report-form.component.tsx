import { FC, FormEvent, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, Button, CircularProgress } from '@mui/material';
import {
  AutoAwesomeRounded,
  EditRounded,
  MailOutlineRounded,
} from '@mui/icons-material';

import {
  useSendReport,
  type FeedbackRound,
} from '../../hooks/useLessonFeedback';
import { formatSlot } from '../trial/trial.types';
import { editableUntil } from '../trial-feedback/trial-feedback.utils';
import {
  NOTE_MAX,
  PROGRESS,
  TEXT_MAX,
  formFromRound,
  inputFromForm,
  startsFromDraft,
  validateReport,
  type ReportField,
  type ReportForm,
  type ReportText,
} from './lesson-feedback.utils';
import {
  CountedText,
  ServerErrors,
  useSendOnce,
} from './feedback-fields.component';

/** The text boxes, in order, with their height */
const TEXTS: [ReportText, number][] = [
  ['covered', 3],
  ['strengths', 2],
  ['focus', 3],
  ['note_to_family', 2],
];

/**
 * The tutor writes the report from the draft, or corrects it while they may.
 * The page remounts it when the sent report changes, so it starts from that.
 */
const ReportFormCard: FC<{
  round: FeedbackRound;
  locale: string;
  onSaved: (round: FeedbackRound) => void;
}> = ({ round, locale, onSaved }) => {
  const { t } = useTranslation();
  const save = useSendReport(round.id);
  const { send, errors: serverErrors } = useSendOnce(
    t('LESSON_FEEDBACK.FORM.FAILED'),
  );
  const [form, setForm] = useState<ReportForm>(() => formFromRound(round));
  const [tried, setTried] = useState(false);

  const errors = validateReport(form);
  const shown = (field: ReportField) =>
    tried && errors[field]
      ? t(`LESSON_FEEDBACK.FORM.ERRORS.${errors[field]}`)
      : undefined;
  const set = <K extends ReportField>(key: K, value: ReportForm[K]) =>
    setForm((current) => ({ ...current, [key]: value }));

  const submit = (event: FormEvent) => {
    event.preventDefault();
    setTried(true);
    if (Object.keys(errors).length > 0) return;
    void send(async () => onSaved(await save.mutateAsync(inputFromForm(form))));
  };

  const name = round.student_name;

  return (
    <form
      className="trial-fb__card trial-fb__form"
      onSubmit={submit}
      noValidate
    >
      {round.report && (
        <Alert severity="info" icon={<EditRounded fontSize="inherit" />}>
          {t('LESSON_FEEDBACK.FORM.EDITABLE_UNTIL', {
            date: formatSlot(editableUntil(round.report).toISOString(), locale),
          })}
        </Alert>
      )}
      {startsFromDraft(round) && (
        <Alert
          severity="success"
          icon={<AutoAwesomeRounded fontSize="inherit" />}
        >
          {t('LESSON_FEEDBACK.FORM.FROM_DRAFT')}
        </Alert>
      )}
      <Alert
        severity="info"
        icon={<MailOutlineRounded fontSize="inherit" />}
        className="trial-fb__audience"
      >
        {t('LESSON_FEEDBACK.FORM.AUDIENCE')}
      </Alert>

      <fieldset className="trial-fb__field trial-fb__fieldset">
        <legend className="trial-fb__label">
          {t('LESSON_FEEDBACK.FORM.PROGRESS', { name })}
        </legend>
        <div className="trial-fb__levels">
          {PROGRESS.map((progress) => (
            <label
              key={progress}
              className={`trial-fb__level${
                form.progress === progress ? ' is-on' : ''
              }`}
            >
              <input
                type="radio"
                name="progress"
                value={progress}
                checked={form.progress === progress}
                onChange={() => set('progress', progress)}
              />
              <span>
                {t(`LESSON_FEEDBACK.PROGRESS.${progress.toUpperCase()}`)}
              </span>
            </label>
          ))}
        </div>
        {shown('progress') && (
          <p className="trial-fb__error">{shown('progress')}</p>
        )}
      </fieldset>

      {TEXTS.map(([field, rows]) => {
        const key = field.toUpperCase();
        return (
          <CountedText
            key={field}
            id={`lesson-fb-${field}`}
            label={t(`LESSON_FEEDBACK.FORM.${key}`, { name })}
            optional={field === 'note_to_family'}
            value={form[field]}
            onChange={(value) => set(field, value)}
            placeholder={t(`LESSON_FEEDBACK.FORM.${key}_HINT`, { name })}
            max={field === 'note_to_family' ? NOTE_MAX : TEXT_MAX}
            rows={rows}
            error={shown(field)}
          />
        );
      })}

      <ServerErrors errors={serverErrors} />

      <div className="trial-fb__submit">
        <p className="trial-fb__submit-note">
          <MailOutlineRounded fontSize="inherit" aria-hidden="true" />
          {/* A correction emails nobody */}
          {round.report
            ? t('LESSON_FEEDBACK.FORM.CHANGE_NOTE')
            : t('LESSON_FEEDBACK.FORM.SEND_NOTE')}
        </p>
        <Button
          type="submit"
          variant="contained"
          size="large"
          disabled={save.isPending}
          startIcon={
            save.isPending ? <CircularProgress size={18} /> : undefined
          }
        >
          {round.report
            ? t('LESSON_FEEDBACK.FORM.SAVE_CHANGES')
            : t('LESSON_FEEDBACK.FORM.SEND')}
        </Button>
      </div>
    </form>
  );
};

export default ReportFormCard;
