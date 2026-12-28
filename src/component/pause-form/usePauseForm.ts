import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import {
  useCreateFreeze,
  useFreezeOptions,
  type FreezeReason,
} from '../../hooks/useFreezes';
import {
  changeErrorMessage,
  type ChangeHeaders,
} from '../../hooks/useSessionChanges';
import { addDays } from '../../modules/trial/trial.types';
import { dayCount } from './pause-days';

interface PauseFormOptions {
  packageId: number;
  headers: ChangeHeaders;
  onDone: () => void;
  onRefused?: () => void;
}

/**
 * Pausing a course, the same on My courses and in the chat (27 Dec 2026):
 * the first and the last day, a reason and a note. Up to 14 days the usual
 * times are kept and booked again from the day after the last day; longer,
 * they are released and the family ticks that they understand before saving.
 */
export const usePauseForm = ({
  packageId,
  headers,
  onDone,
  onRefused,
}: PauseFormOptions) => {
  const { t } = useTranslation();
  const create = useCreateFreeze();
  // Null until picked: the shortest pause from the earliest day
  const [pickedStart, setStart] = useState<string | null>(null);
  const [pickedEnd, setEnd] = useState<string | null>(null);
  const [reason, setReason] = useState<FreezeReason | null>(null);
  const [note, setNote] = useState('');
  // The dates the family ticked the box for: new dates ask again
  const [releaseOkFor, setReleaseOkFor] = useState('');
  const [error, setError] = useState<string | null>(null);

  const limits = useFreezeOptions(packageId, {}, true, headers);
  const earliest = limits.data?.earliest_start ?? '';
  const minDays = limits.data?.min_days ?? 7;
  const maxDays = limits.data?.max_days ?? 28;
  // Longer than this releases the usual times (PackageFreeze::HOLD_MAX_DAYS)
  const holdMaxDays = limits.data?.hold_max_days ?? 14;

  const startsOn = pickedStart ?? earliest;
  const endsOn = pickedEnd ?? (startsOn ? addDays(startsOn, minDays - 1) : '');

  const days = dayCount(startsOn, endsOn);
  const lengthOk = days >= minDays && days <= maxDays;
  const tooSoon = startsOn < earliest;
  const datesOk = !!limits.data && lengthOk && !tooSoon;
  const releases = lengthOk && days > holdMaxDays;
  const range = `${startsOn} ${endsOn}`;
  const releaseOk = releaseOkFor === range;
  const ready = datesOk && !!reason && (!releases || releaseOk);

  // Only for dates that can be paused: a year half typed asks nothing
  const preview = useFreezeOptions(
    packageId,
    { starts_on: startsOn, ends_on: endsOn },
    datesOk,
    headers,
  );

  /** A new first day keeps the length */
  const pickStart = (day: string) => {
    setStart(day);
    if (day) setEnd(addDays(day, Math.max(days, minDays) - 1));
  };
  const pickLength = (length: number) =>
    setEnd(addDays(startsOn || earliest, length - 1));

  const submit = async () => {
    if (!reason || !ready || create.isPending) return;
    setError(null);
    try {
      await create.mutateAsync({
        packageId,
        starts_on: startsOn,
        ends_on: endsOn,
        reason,
        note,
        release_times: releases,
        headers,
      });
      onDone();
    } catch (err) {
      setError(changeErrorMessage(err, t('SESSION_CHANGES.FREEZE.ERROR')));
      onRefused?.();
    }
  };

  return {
    limits,
    preview,
    earliest,
    minDays,
    maxDays,
    holdMaxDays,
    startsOn,
    endsOn,
    days,
    lengthOk,
    tooSoon,
    datesOk,
    releases,
    reason,
    note,
    releaseOk,
    error,
    ready,
    sending: create.isPending,
    pickStart,
    pickEnd: setEnd,
    pickLength,
    setReason,
    setNote,
    setReleaseOk: (ok: boolean) => setReleaseOkFor(ok ? range : ''),
    submit,
  };
};

export type PauseFormState = ReturnType<typeof usePauseForm>;
