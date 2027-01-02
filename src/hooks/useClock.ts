import { useEffect, useMemo, useSyncExternalStore } from 'react';
import { useMutation } from '@tanstack/react-query';

import { patch } from '../assets/utils/api';
import { useAppDispatch, useAppSelector } from '../redux/store';
import { selectCurrentUser } from '../redux/user/user.selectors';
import { setCurrentUser } from '../redux/user/user.slice';
import type { CurrentUser } from '../assets/types';
import { isZone } from '../lib/clock';
import { clockFor, type Clock } from '../lib/clock-for';
import { clearClockPick, getClockPick, setClockPick } from '../lib/clock-pick';
import { inStaffView } from '../lib/staff-view';

let version = 0;
const listeners = new Set<() => void>();
const changed = () => {
  version += 1;
  listeners.forEach((listener) => listener());
};
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

/** Counts the times the country was changed here: pages are drawn anew */
export const useClockVersion = () =>
  useSyncExternalStore(subscribe, () => version);

/** Whose time the signed-in person reads, and whether to ask them */
export const useClock = (): Clock => {
  const user = useAppSelector(selectCurrentUser);
  const picked = useSyncExternalStore(subscribe, getClockPick);
  return useMemo(
    () => clockFor(user, { picked, staff: inStaffView() }),
    [user, picked],
  );
};

/**
 * "Change country". A family's choice is kept on their account (their emails
 * and messages follow it); a visitor's, and that of staff signed in as the
 * family, only in this browser tab. Nothing booked moves.
 */
export const useChangeClock = () => {
  const dispatch = useAppDispatch();
  const user = useAppSelector(selectCurrentUser);

  return useMutation({
    mutationFn: async (timeZone: string) => {
      if (!user || inStaffView()) {
        setClockPick(timeZone);
        return null;
      }
      const { data } = await patch('/user/time_zone', { time_zone: timeZone });
      clearClockPick();
      return data.data as CurrentUser;
    },
    onSuccess: (saved) => {
      if (saved) dispatch(setCurrentUser(saved));
      changed();
    },
  });
};

/** A country a visitor picked before signing in goes to their account */
export const useKeepClockPick = () => {
  const user = useAppSelector(selectCurrentUser);
  const dispatch = useAppDispatch();
  const family = user?.type === 'Parent' || user?.type === 'Student';
  // Only once /me has said whether they already have one
  const unsaved = family && user.time_zone === null && !inStaffView();

  useEffect(() => {
    const pick = getClockPick();
    if (!unsaved || !pick || !isZone(pick)) return;
    patch('/user/time_zone', { time_zone: pick })
      .then(({ data }) => {
        clearClockPick();
        dispatch(setCurrentUser(data.data as CurrentUser));
      })
      // Not kept: this tab still shows their choice
      .catch(() => undefined);
  }, [unsaved, dispatch]);
};
