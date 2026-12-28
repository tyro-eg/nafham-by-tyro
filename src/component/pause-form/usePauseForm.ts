import { useEffect, useState } from 'react';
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
  const [startsOn, setStartsOn] = useState('');
  const [endsOn, setEndsOn] = useState('');
  const [reason, setReason] = useState<FreezeReason | null>(null);
  const [note, setNote] = useState('');
  const [releaseOk, setReleaseOk] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const limits = useFreezeOptions(packageId, {}, true, headers);
  const preview = useFreezeOptions(
    packageId,
    { starts_on: startsOn, ends_on: endsOn },
    !!startsOn && !!endsOn,
    headers,
  );
  const earliest = limits.data?.earliest_start ?? '';
  const minDays = limits.data?.min_days ?? 7;
  const maxDays = limits.data?.max_days ?? 28;
  // Longer than this releases the usual times (PackageFreeze::HOLD_MAX_DAYS)
  const holdMaxDays = limits.data?.hold_max_days ?? 14;

  // Start at the earliest allowed day for the shortest pause
  useEffect(() => {
    if (earliest && !startsOn) {
      setStartsOn(earliest);
      setEndsOn(addDays(earliest, minDays - 1));
    }
  }, [earliest, minDays, startsOn]);

  // New dates ask again
  useEffect(() => setReleaseOk(false), [startsOn, endsOn]);

  const days = dayCount(startsOn, endsOn);
  const lengthOk = days >= minDays && days <= maxDays;
  const releases = lengthOk && days > holdMaxDays;
  const ready =
    !!limits.data &&
    !!reason &&
    lengthOk &&
    startsOn >= earliest &&
    (!releases || releaseOk);

  /** A new first day keeps the length */
  const pickStart = (day: string) => {
    setStartsOn(day);
    if (day) setEndsOn(addDays(day, Math.max(days, minDays) - 1));
  };
  const pickLength = (length: number) =>
    setEndsOn(addDays(startsOn || earliest, length - 1));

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
    releases,
    reason,
    note,
    releaseOk,
    error,
    ready,
    sending: create.isPending,
    pickStart,
    pickEnd: setEndsOn,
    pickLength,
    setReason,
    setNote,
    setReleaseOk,
    submit,
  };
};

export type PauseFormState = ReturnType<typeof usePauseForm>;
