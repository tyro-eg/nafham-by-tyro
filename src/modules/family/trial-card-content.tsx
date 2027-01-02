import type { ReactNode } from 'react';
import type { TFunction } from 'i18next';
import { Link } from 'react-router-dom';
import { Button } from '@mui/material';
import { ArrowForwardRounded } from '@mui/icons-material';

import type { FamilyChild } from '../../hooks/useFamily';
import { withClock } from '../../lib/clock-names';
import { subjectName } from '../dashboard/dashboard.utils';
import { formatSlot, pickAgainDraft, saveDraft } from '../trial/trial.types';
import type { TrialSetback, TrialStage } from './trial-stage';
import type { ChildTrial } from './use-trial-cards';

export interface TrialCardContent {
  /** The card's colours */
  tone: 'book' | 'sent' | 'done';
  emoji: string;
  tag: string;
  title: string;
  /** Why the last trial came to nothing */
  note?: string;
  text: string;
  actions: ReactNode;
}

interface CardContext {
  child: FamilyChild;
  t: TFunction;
  locale: string;
  /** Opens a page as that child */
  onOpen: (child: FamilyChild, path: string) => void;
}

type Stage<Name extends TrialStage['stage']> = Extract<
  TrialStage,
  { stage: Name }
>;

/** "English · Sat, Jan 2, 6:00 PM (Egypt time)", without what is missing */
const line = (...parts: (string | null | undefined)[]) =>
  parts.filter(Boolean).join(' · ');

const when = (iso: string | null, locale: string) =>
  iso && withClock(formatSlot(iso, locale), locale);

const setbackText = (setback: TrialSetback, { t, locale }: CardContext) => {
  const key = `FAMILY.TRIAL.SETBACK.${setback.kind.toUpperCase()}`;
  if ('trial' in setback)
    return t(key, { time: when(setback.trial.start_time, locale) });
  const reply = setback.request.exception_reply;
  return setback.kind === 'refused' && reply
    ? t('TRIAL.REQUESTS.TEAM_REPLY', { reply })
    : t(key);
};

const bookCard = (
  { setback }: Stage<'book'>,
  context: CardContext,
): TrialCardContent => {
  const { child, t } = context;
  // Nobody could take it: the wizard again with the same course chosen
  const again =
    setback?.kind === 'unmatched' && !setback.request.from_team
      ? setback.request
      : undefined;
  return {
    tone: 'book',
    emoji: '🎁',
    tag: t('FAMILY.TRIAL.BOOK.TAG'),
    title: t('FAMILY.TRIAL.BOOK.TITLE', { name: child.first_name }),
    note: setback && setbackText(setback, context),
    text: t('FAMILY.TRIAL.BOOK.TEXT'),
    actions: (
      <Button
        component={Link}
        to={again ? '/trial' : `/trial?child=${child.id}`}
        onClick={again && (() => saveDraft(pickAgainDraft(again, child.id)))}
        variant="contained"
        endIcon={<ArrowForwardRounded className="sd-flip" />}
      >
        {t('FAMILY.TRIAL.BOOK.BUTTON')}
      </Button>
    ),
  };
};

const sentTitle = ({ request }: Stage<'sent'>, t: TFunction) => {
  if (request.status === 'awaiting_approval')
    return t('FAMILY.TRIAL.SENT.TITLE_TEAM');
  if (request.dispatch !== 'direct' || !request.tutor)
    return t('FAMILY.TRIAL.SENT.TITLE_FINDING');
  const { first_name, last_name } = request.tutor;
  return t('FAMILY.TRIAL.SENT.TITLE', {
    tutor: `${first_name} ${last_name ?? ''}`.trim(),
  });
};

const sentCard = (
  state: Stage<'sent'>,
  { child, t, locale }: CardContext,
): TrialCardContent => {
  const { request } = state;
  const about = line(
    subjectName(request.grade_subject?.full_course_name),
    when(request.start_time, locale),
  );
  return {
    tone: 'sent',
    emoji: '⏳',
    tag: child.first_name,
    title: sentTitle(state, t),
    text: `${about}. ${t('FAMILY.TRIAL.SENT.TEXT')}`,
    actions: (
      <Button component={Link} to="/requests?view=trials" variant="outlined">
        {t('FAMILY.TRIAL.SENT.BUTTON')}
      </Button>
    ),
  };
};

/** Confirmed, going on now, or over and not closed yet */
const bookedCard = (
  state: Stage<'booked'> | Stage<'checking'>,
  { child, t, locale, onOpen }: CardContext,
): TrialCardContent => {
  const { trial } = state;
  const checking = state.stage === 'checking';
  const live = !checking && state.live;
  const words = `FAMILY.TRIAL.${checking ? 'CHECKING' : 'BOOKED'}`;
  const about = line(
    subjectName(trial.course_name),
    trial.tutor_name,
    when(trial.start_time, locale),
  );
  return {
    tone: 'sent',
    emoji: checking ? '⏳' : '📅',
    tag: child.first_name,
    title: t(`${words}.${live ? 'TITLE_LIVE' : 'TITLE'}`, {
      name: child.first_name,
    }),
    text: `${about}. ${t(`${words}.TEXT`)}`,
    actions: (
      <Button
        variant={live ? 'contained' : 'outlined'}
        onClick={() => onOpen(child, '/my_sessions')}
      >
        {t(`FAMILY.TRIAL.BOOKED.${live ? 'JOIN' : 'BUTTON'}`)}
      </Button>
    ),
  };
};

const doneCard = (
  { followUp }: Stage<'done'>,
  { child, t, locale }: CardContext,
): TrialCardContent => {
  const another = new URLSearchParams({
    child: String(child.id),
    course: String(followUp.grade_subject_id),
  });
  if (followUp.exam_board_id)
    another.set('board', String(followUp.exam_board_id));
  return {
    tone: 'done',
    emoji: '✅',
    tag: line(
      subjectName(followUp.course_name),
      when(followUp.trial_on, locale),
    ),
    title: t('FAMILY.TRIAL.DONE.TITLE', { name: child.first_name }),
    text: t('FAMILY.TRIAL.DONE.TEXT', { tutor: followUp.tutor_first_name }),
    actions: (
      <>
        <Button
          component={Link}
          to={followUp.buy_path}
          variant="contained"
          endIcon={<ArrowForwardRounded className="sd-flip" />}
        >
          {t('BUY.ENTRY')}
        </Button>
        <Button component={Link} to={`/buy?${another}`} variant="text">
          {t('FAMILY.TRIAL.DONE.OTHER')}
        </Button>
      </>
    ),
  };
};

/** What one child's card says and where its buttons go */
export const trialCardContent = (
  state: ChildTrial['state'],
  context: CardContext,
): TrialCardContent => {
  switch (state.stage) {
    case 'book':
      return bookCard(state, context);
    case 'sent':
      return sentCard(state, context);
    case 'booked':
    case 'checking':
      return bookedCard(state, context);
    case 'done':
      return doneCard(state, context);
  }
};
