import { FC } from 'react';
import { Skeleton } from '@mui/material';

/** Two placeholder rows while a course's files or homework load */
export const LoadingList: FC = () => (
  <div className="cf-list">
    {[0, 1].map((i) => (
      <Skeleton key={i} variant="rounded" height={64} />
    ))}
  </div>
);
