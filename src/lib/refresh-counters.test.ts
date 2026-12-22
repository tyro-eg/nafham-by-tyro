import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { QueryClient } from '@tanstack/react-query';
import { get } from '@/assets/utils/api';
import store from '@/redux/store';
import { refreshCounters, refreshCurrentUser } from './refresh-counters';
import { memoryStorage } from '../test/memory-storage';

vi.mock('@/assets/utils/api', () => ({ get: vi.fn() }));
vi.mock('@/redux/store', () => ({ default: { dispatch: vi.fn() } }));

const me = { id: 7, upcoming_sessions_count: 2 };

describe('the counters after a lesson changed', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal('localStorage', memoryStorage({ 'tyro.token': 'access' }));
    vi.mocked(get).mockResolvedValue({ data: me } as never);
  });

  it('are read again, also those of the child a parent looks at', async () => {
    const invalidateQueries = vi.fn();
    refreshCounters({ invalidateQueries } as unknown as QueryClient);
    expect(invalidateQueries).toHaveBeenCalledWith({ queryKey: ['me'] });
    await vi.waitFor(() =>
      expect(store.dispatch).toHaveBeenCalledWith(
        expect.objectContaining({ payload: me }),
      ),
    );
    expect(get).toHaveBeenCalledWith('/me');
  });

  it('never sign somebody back in who signed out meanwhile', async () => {
    vi.mocked(get).mockImplementation((async () => {
      localStorage.removeItem('tyro.token');
      return { data: me };
    }) as never);
    await refreshCurrentUser();
    expect(store.dispatch).not.toHaveBeenCalled();
  });

  it('stay as they are when the answer does not come', async () => {
    vi.mocked(get).mockRejectedValue(new Error('offline'));
    await expect(refreshCurrentUser()).resolves.toBeUndefined();
    expect(store.dispatch).not.toHaveBeenCalled();
  });
});
