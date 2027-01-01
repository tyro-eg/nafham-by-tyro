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
  | 'pause'
  // A tutor's own
  | 'urgent'
  | 'student'
  | 'homework'
  | 'report'
  | 'rate';

/** What the list is narrowed to */
export type NotificationFilter = 'all' | 'unread' | NotificationCategory;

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

export interface NotificationCounts {
  unread: number;
  /** Another than last time means something came */
  newest_id: number | null;
}

interface NotificationPage {
  items: AppNotification[];
  /** How many there are of each kind */
  categories: Partial<Record<NotificationCategory, number>>;
}

const PER_PAGE = 20;

/**
 * How many are unread: the number on the bell. `every`: how often to ask, in
 * milliseconds; a tutor's keeps asking behind other windows, for the sounds
 * and pop-ups.
 */
export function useUnreadNotifications({
  every,
  behind = false,
}: { every?: number | (() => number); behind?: boolean } = {}) {
  return useQuery({
    queryKey: queryKeys.notifications.unread(),
    queryFn: async () => {
      const response = await get('/notifications/unread_count');
      return response.data.data as NotificationCounts;
    },
    refetchInterval: every ?? false,
    refetchIntervalInBackground: behind,
  });
}

const paramsOf = (filter: NotificationFilter) => {
  if (filter === 'all') return {};
  return filter === 'unread' ? { unread: true } : { category: filter };
};

/**
 * What can't wait, the rest of the unread, then what was read, each newest
 * first; a page at a time, read afresh on opening
 */
export function useNotifications(filter: NotificationFilter) {
  return useInfiniteQuery({
    queryKey: queryKeys.notifications.list(filter),
    queryFn: async ({ pageParam }): Promise<NotificationPage> => {
      const response = await get('/notifications', {
        params: {
          page: pageParam,
          per_page: PER_PAGE,
          order: 'unread_first',
          ...paramsOf(filter),
        },
      });
      return {
        items: response.data.data || [],
        categories: response.data.meta?.categories ?? {},
      };
    },
    initialPageParam: 1,
    getNextPageParam: (last, pages) =>
      last.items.length === PER_PAGE ? pages.length + 1 : undefined,
    staleTime: 0,
  });
}

/** The unread ones that came after this one, newest first */
export const notificationsSince = async (
  id: number,
): Promise<AppNotification[]> => {
  const response = await get('/notifications', {
    params: { unread: true, per_page: PER_PAGE },
  });
  return ((response.data.data || []) as AppNotification[]).filter(
    (item) => item.id > id,
  );
};

/** Marks one read, or (with `upTo`) every one of the filter up to the newest known */
export function useReadNotifications() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (
      input: { id: number } | { upTo: number; filter: NotificationFilter },
    ) => {
      const response =
        'id' in input
          ? await patch(`/notifications/${input.id}/read`, {})
          : await patch('/notifications/read_all', {
              up_to: input.upTo,
              ...paramsOf(input.filter),
            });
      return response.data.data as NotificationCounts;
    },
    // The newest id stays as the bell last saw it: one that came meanwhile still rings
    onSuccess: ({ unread }) => {
      queryClient.setQueryData<NotificationCounts>(
        queryKeys.notifications.unread(),
        (counts) => counts && { ...counts, unread },
      );
      queryClient.invalidateQueries({
        queryKey: queryKeys.notifications.lists(),
      });
    },
  });
}
