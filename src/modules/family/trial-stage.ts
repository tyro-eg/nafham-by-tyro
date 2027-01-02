import type { FamilyChild, FamilySessionSummary } from '../../hooks/useFamily';
import type { TrialFollowUp } from '../../hooks/usePurchases';
import type { FamilyTrial, TrialAllowance } from '../../hooks/useTrial';

/** Why a trial that was asked for or booked did not come to anything */
export type TrialSetback =
  | { kind: 'unmatched' | 'refused' | 'cancelled'; request: FamilyTrial }
  | { kind: 'trial_cancelled' | 'trial_missed'; trial: FamilySessionSummary };

/** Where one child stands with the free trial, for the card on the home */
export type TrialStage =
  | { stage: 'book'; setback?: TrialSetback }
  | { stage: 'sent'; request: FamilyTrial }
  | { stage: 'booked'; trial: FamilySessionSummary; live: boolean }
  | { stage: 'checking'; trial: FamilySessionSummary }
  | { stage: 'done'; followUp: TrialFollowUp };

export interface TrialFacts {
  requests: FamilyTrial[];
  followUps: TrialFollowUp[];
  allowance: TrialAllowance[];
  /** Children with a paid course that still waits for its tutor */
  waitingFor: number[];
  now?: Date;
}

const isWaiting = (request: FamilyTrial) =>
  request.status === 'pending' || request.status === 'awaiting_approval';

/** What happened last to the child's trials, when it ended in nothing */
const setbackOf = (
  requests: FamilyTrial[],
  trial: FamilySessionSummary | null | undefined,
): TrialSetback | undefined => {
  const ended =
    trial?.status === 'cancelled'
      ? ({ kind: 'trial_cancelled', trial } as const)
      : trial?.status === 'missed'
        ? ({ kind: 'trial_missed', trial } as const)
        : undefined;
  const last = requests.reduce<FamilyTrial | undefined>(
    (newest, request) =>
      !newest || request.created_at > newest.created_at ? request : newest,
    undefined,
  );
  if (
    last &&
    (last.status === 'unmatched' ||
      last.status === 'refused' ||
      last.status === 'cancelled') &&
    // Asked after the trial that came to nothing: the newer story
    (!trial || last.created_at > trial.start_time)
  )
    return { kind: last.status, request: last };
  return ended;
};

/**
 * Null once the child has a course (or has paid for one), and when they have
 * no free trial left to offer. Reads the statuses there already are; who may
 * have a trial, and how it is booked, is decided elsewhere.
 */
export const trialStage = (
  child: Pick<FamilyChild, 'id' | 'packages' | 'latest_trial'>,
  { requests, followUps, allowance, waitingFor, now = new Date() }: TrialFacts,
): TrialStage | null => {
  if (child.packages.length > 0 || waitingFor.includes(child.id)) return null;

  const trial = child.latest_trial;
  const planned = trial?.status === 'scheduled' || trial?.status === 'open';
  if (trial && planned && new Date(trial.end_time) > now)
    return {
      stage: 'booked',
      trial,
      live: trial.status === 'open' && new Date(trial.start_time) <= now,
    };

  const own = requests.filter((request) => request.student?.id === child.id);
  const sent = own.find(isWaiting);
  if (sent) return { stage: 'sent', request: sent };

  // Over, and not yet closed as held or missed
  if (trial && planned) return { stage: 'checking', trial };

  const followUp = followUps.find((row) => row.student_id === child.id);
  if (followUp) return { stage: 'done', followUp };

  const left = allowance.find((row) => row.student_id === child.id)?.left;
  if (left === undefined || left <= 0) return null;
  return { stage: 'book', setback: setbackOf(own, trial) };
};

/** "Omar", "Omar and Sara", "Omar, Sara and Ali" */
export const nameList = (names: string[], language: string) => {
  const arabic = language === 'ar';
  const last = names[names.length - 1] ?? '';
  if (names.length < 2) return last;
  const first = names.slice(0, -1).join(arabic ? '، ' : ', ');
  return arabic ? `${first} و${last}` : `${first} and ${last}`;
};
