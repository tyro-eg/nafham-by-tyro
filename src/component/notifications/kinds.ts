import {
  AssignmentTurnedInRounded,
  DateRangeRounded,
  EventBusyRounded,
  EventRepeatRounded,
  FolderRounded,
  NotificationsRounded,
  PauseCircleOutlineRounded,
  PaymentsRounded,
  PeopleAltRounded,
  PersonRounded,
  RateReviewRounded,
  ReceiptLongRounded,
  SchoolRounded,
  WarningAmberRounded,
  type SvgIconComponent,
} from '@mui/icons-material';

import type { NotificationCategory } from '../../hooks/useNotifications';

/** Each kind's icon, in the order the filters show. Its colours are in the styles, its name in NOTIFICATIONS.KIND. */
const ICONS: Record<NotificationCategory, SvgIconComponent> = {
  urgent: WarningAmberRounded,
  trial: SchoolRounded,
  weekly_times: DateRangeRounded,
  move: EventRepeatRounded,
  cancellation: EventBusyRounded,
  tutor: PersonRounded,
  student: PeopleAltRounded,
  payment: ReceiptLongRounded,
  homework: AssignmentTurnedInRounded,
  material: FolderRounded,
  report: RateReviewRounded,
  rate: PaymentsRounded,
  pause: PauseCircleOutlineRounded,
};

export const KINDS = Object.keys(ICONS) as NotificationCategory[];

// A newer server may send a kind this page doesn't know yet
export const iconOf = (category: string): SvgIconComponent =>
  ICONS[category as NotificationCategory] ?? NotificationsRounded;
