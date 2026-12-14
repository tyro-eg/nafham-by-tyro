import { FC, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, TextField } from '@mui/material';
import { DoneRounded, SendRounded } from '@mui/icons-material';

import {
  assignmentErrorMessage,
  useMarkFeedbackRead,
  useReplyToFeedback,
  type Assignment,
} from '../../../hooks/useAssignments';
import { snackActions } from '../../../assets/utils/toaster';
import {
  formatDateTime,
  MAX_FEEDBACK_REPLY,
  replyProblem,
} from '../homework.utils';

interface FeedbackThreadProps {
  assignment: Assignment;
  /** The tutor answers; the student or a parent marks it read and replies */
  isTutor: boolean;
}

/**
 * Under released feedback: whether it was read ("Got it"), the replies
 * between the student (or a parent) and the tutor, and a box to add one
 */
const FeedbackThread: FC<FeedbackThreadProps> = ({ assignment, isTutor }) => {
  const { t, i18n } = useTranslation();
  const markRead = useMarkFeedbackRead();
  const reply = useReplyToFeedback();
  const [body, setBody] = useState('');
  const review = assignment.review;
  if (!review) return null;

  const replies = review.replies ?? [];
  const problem = replyProblem(body);
  const readAt = review.feedback_read_at;

  const onGotIt = async () => {
    try {
      await markRead.mutateAsync(assignment.slug);
    } catch (err) {
      snackActions.error(
        assignmentErrorMessage(err, t('HOMEWORK.FEEDBACK_THREAD.ERROR')),
      );
    }
  };

  const onSend = async () => {
    if (problem) return;
    try {
      await reply.mutateAsync({ slug: assignment.slug, body: body.trim() });
      setBody('');
      snackActions.success(t('HOMEWORK.FEEDBACK_THREAD.SENT'));
    } catch (err) {
      snackActions.error(
        assignmentErrorMessage(err, t('HOMEWORK.FEEDBACK_THREAD.ERROR')),
      );
    }
  };

  return (
    <div className="hw-thread">
      <div className="hw-thread__read">
        {readAt ? (
          <span className="hw-chip hw-chip--mint">
            <DoneRounded aria-hidden="true" fontSize="inherit" />
            {isTutor && review.feedback_read_by
              ? t('HOMEWORK.FEEDBACK_THREAD.READ_BY', {
                  name: review.feedback_read_by.name,
                  date: formatDateTime(readAt, i18n.language),
                })
              : t('HOMEWORK.FEEDBACK_THREAD.READ_AT', {
                  date: formatDateTime(readAt, i18n.language),
                })}
          </span>
        ) : isTutor ? (
          <span className="hw-muted">
            {t('HOMEWORK.FEEDBACK_THREAD.NOT_READ')}
          </span>
        ) : (
          <Button
            variant="contained"
            size="small"
            startIcon={<DoneRounded />}
            onClick={onGotIt}
            disabled={markRead.isPending}
          >
            {t('HOMEWORK.FEEDBACK_THREAD.GOT_IT')}
          </Button>
        )}
      </div>

      <h3 className="hw-section__subtitle">
        {t('HOMEWORK.FEEDBACK_THREAD.TITLE')}
      </h3>
      {replies.length === 0 ? (
        <p className="hw-muted">
          {isTutor
            ? t('HOMEWORK.FEEDBACK_THREAD.EMPTY_TUTOR')
            : t('HOMEWORK.FEEDBACK_THREAD.EMPTY_STUDENT')}
        </p>
      ) : (
        <ol className="hw-thread__list">
          {replies.map((item) => (
            <li
              key={item.id}
              className={`hw-thread__item hw-thread__item--${item.author.role}`}
            >
              <p className="hw-thread__meta">
                <strong>{item.author.name}</strong>
                {' · '}
                {t(`HOMEWORK.FEEDBACK_THREAD.ROLE.${item.author.role}`)}
                {' · '}
                {formatDateTime(item.created_at, i18n.language)}
              </p>
              <p className="hw-prose" dir="auto">
                {item.body}
              </p>
            </li>
          ))}
        </ol>
      )}

      <div className="hw-thread__form">
        <TextField
          multiline
          minRows={2}
          fullWidth
          value={body}
          onChange={(event) => setBody(event.target.value)}
          placeholder={
            isTutor
              ? t('HOMEWORK.FEEDBACK_THREAD.PLACEHOLDER_TUTOR')
              : t('HOMEWORK.FEEDBACK_THREAD.PLACEHOLDER_STUDENT')
          }
          inputProps={{
            'aria-label': t('HOMEWORK.FEEDBACK_THREAD.REPLY'),
            dir: 'auto',
          }}
          error={problem === 'TOO_LONG'}
          helperText={`${body.trim().length} / ${MAX_FEEDBACK_REPLY}`}
        />
        <Button
          variant="outlined"
          startIcon={<SendRounded />}
          onClick={onSend}
          disabled={Boolean(problem) || reply.isPending}
        >
          {t('HOMEWORK.FEEDBACK_THREAD.REPLY')}
        </Button>
      </div>
    </div>
  );
};

export default FeedbackThread;
