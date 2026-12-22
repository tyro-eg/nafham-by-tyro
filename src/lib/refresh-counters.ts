import type { QueryClient } from '@tanstack/react-query';
import { get } from '../assets/utils/api';
import store from '../redux/store';
import { setCurrentUser } from '../redux/user/user.slice';

/**
 * Reads the signed-in person's counters again (upcoming, completed and
 * cancelled lessons, hours left). They are kept with the sign-in, so after a
 * lesson was cancelled or moved they stayed as they were until a page reload.
 */
export async function refreshCurrentUser(): Promise<void> {
  const token = localStorage.getItem('tyro.token');
  if (!token) return;
  try {
    const { data } = await get('/me');
    // Somebody who signed out in the meantime stays signed out
    if (data?.id && localStorage.getItem('tyro.token')) {
      store.dispatch(setCurrentUser(data));
    }
  } catch {
    // an expired session is handled by the API client; nothing to do here
  }
}

/** The same, and a parent's counters of the child they look at */
export function refreshCounters(queryClient: QueryClient): void {
  queryClient.invalidateQueries({ queryKey: ['me'] });
  void refreshCurrentUser();
}
