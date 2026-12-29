import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';

import { get, patch } from '../assets/utils/api';
import { queryKeys } from '../lib/queryKeys';

export type NotificationCategory =
  | 'cancellation'
  | 'move'
  | 'weekly_times'
  | 'trial'
  | 'pause';

export interface AppNotification {
  id: number;
  category: NotificationCategory;
  kind: string;
  /** Where on the site it is dealt with, e.g. "/requests" */
  path: string;
  student_id: number | null;
  created_at: string;
  read_at: string | null;
  title: { en: string; ar: string };
  body: { en: string; ar: string };
}

const PER_PAGE = 20;

/** How many are unread: the number on the bell */
export function useUnreadNotifications(enabled = true) {
  return useQuery({
    queryKey: queryKeys.notifications.unread(),
    queryFn: async () => {
      const response = await get('/notifications/unread_count');
      return (response.data.data?.unread ?? 0) as number;
    },
    enabled,
    refetchInterval: 60 * 1000,
    refetchIntervalInBackground: false,
  });
}

/** The notifications, newest first, a page at a time; read afresh on opening */
export function useNotifications(enabled: boolean) {
  return useInfiniteQuery({
    queryKey: queryKeys.notifications.list(),
    queryFn: async ({ pageParam }) => {
      const response = await get('/notifications', {
        params: { page: pageParam, per_page: PER_PAGE },
      });
      return (response.data.data || []) as AppNotification[];
    },
    initialPageParam: 1,
    getNextPageParam: (last, pages) =>
      last.length === PER_PAGE ? pages.length + 1 : undefined,
    enabled,
    staleTime: 0,
  });
}

/** Marks one read, or (with `upTo`) every one up to the newest on screen */
export function useReadNotifications() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: { id: number } | { upTo: number }) => {
      const response =
        'id' in input
          ? await patch(`/notifications/${input.id}/read`, {})
          : await patch('/notifications/read_all', { up_to: input.upTo });
      return response.data.data.unread as number;
    },
    onSuccess: (unread) => {
      queryClient.setQueryData(queryKeys.notifications.unread(), unread);
      queryClient.invalidateQueries({
        queryKey: queryKeys.notifications.list(),
      });
    },
  });
}
