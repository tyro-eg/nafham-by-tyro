import type { AppNotification } from '../../hooks/useNotifications';

/**
 * Tells of what came since the last check, each once. Hand it the newest id
 * at every check: the first only says where to start, for what was waiting
 * when the page opened is on the bell. When asking fails, the next check asks
 * again.
 */
export const watchForNews = (
  after: (id: number) => Promise<AppNotification[]>,
  tell: (items: AppNotification[]) => void,
) => {
  let known: number | undefined;
  let asking = false;

  return async (newest: number): Promise<void> => {
    known ??= newest;
    if (asking || newest <= known) return;
    asking = true;
    const items = await after(known).catch(() => undefined);
    asking = false;
    if (!items) return;
    // One that came while asking is among them: not told again at the next check
    known = Math.max(newest, ...items.map((item) => item.id));
    if (items.length > 0) tell(items);
  };
};
