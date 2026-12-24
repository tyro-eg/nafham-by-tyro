import {
  AppsRounded,
  EventBusyRounded,
  TaskAltRounded,
  ScheduleRounded,
  ReportGmailerrorredRounded,
  type SvgIconComponent,
} from '@mui/icons-material';

import type { TutorStatus } from '../tutor-sessions.utils';

export const STATUS_ICONS: Record<TutorStatus, SvgIconComponent> = {
  upcoming: ScheduleRounded,
  completed: TaskAltRounded,
  missed: ReportGmailerrorredRounded,
  cancelled: EventBusyRounded,
  all: AppsRounded,
};
