import { useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';

import { useAppSelector } from '../../redux/store';
import { selectCurrentUser } from '../../redux/user/user.selectors';
import { useActiveChild } from '../../hooks/useFamily';
import {
  useReadNotifications,
  type AppNotification,
} from '../../hooks/useNotifications';
import { ALL_CHILDREN } from '../../lib/family-child';

/**
 * Opens what a notification is about: marks it read and goes to the page
 * where it is dealt with; for a parent on another child, that page shows the
 * child it is about.
 */
export const useOpenNotification = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const isParent = useAppSelector(selectCurrentUser)?.type === 'Parent';
  const { childId, choose } = useActiveChild(undefined);
  const { mutate: read } = useReadNotifications();

  return useCallback(
    (notification: AppNotification) => {
      if (!notification.read_at) read({ id: notification.id });
      const child = notification.student_id;
      if (isParent && child && childId !== ALL_CHILDREN) choose(child);
      // What it tells of has changed since the page's data was read
      queryClient.invalidateQueries();
      navigate(notification.path);
    },
    [read, isParent, childId, choose, queryClient, navigate],
  );
};
