import { useMemo } from 'react';

import type { SessionFilters } from '../lib/queryKeys';
import { sessionPhase, useNow } from '../modules/sessions/session-state';
import { useSessions } from './useSessions';

const ACTIVE = ['live', 'starting_soon', 'upcoming'];

/** The session that matters now: the live one, else the next to start */
export function useNextSession(filters?: SessionFilters) {
  // Ticks every 30 s
  const now = useNow();
  // The API sorts sessions still to come first, nearest first
  const { data } = useSessions(1, 10, filters);

  const session = useMemo(() => {
    const active = (data?.data ?? []).filter((s) =>
      ACTIVE.includes(sessionPhase(s, now)),
    );
    return (
      active.find((s) => sessionPhase(s, now) === 'live') ??
      [...active].sort(
        (a, b) =>
          new Date(a.start_time).getTime() - new Date(b.start_time).getTime(),
      )[0]
    );
  }, [data, now]);

  return { session, now };
}
