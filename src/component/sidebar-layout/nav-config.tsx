import {
  AccountCircleRounded,
  AddShoppingCartRounded,
  AssignmentRounded,
  CardGiftcardRounded,
  ChatBubbleRounded,
  DashboardRounded,
  EditCalendarRounded,
  EventNoteRounded,
  FamilyRestroomRounded,
  GroupsRounded,
  Inventory2Rounded,
  MoveToInboxRounded,
  PaymentsRounded,
  PeopleAltRounded,
  SettingsRounded,
} from '@mui/icons-material';

import { ASSISTANT_COMING_SOON, SHOW_TUTOR_SALARY } from '../../lib/features';
import { NavPage, NavSection, withPages } from './nav-sections';

export type Section = NavSection<JSX.Element>;

/** A way to start something new, under the "New course" button */
export interface NavStart {
  to: string;
  icon: JSX.Element;
  title: string;
  text: string;
}

/** A link in the account menu */
export interface NavAccountLink {
  to: string;
  icon: JSX.Element;
  label: string;
}

export interface NavInput {
  /** Translate, as react-i18next's t */
  t: (key: string, options?: Record<string, unknown>) => string;
  role: 'Tutor' | 'Parent' | 'Student';
  /** A student whose parent pays (no payments, no buying) */
  familyChild: boolean;
  /** Messages only show once chat is set up */
  chat: boolean;
  unread: number;
  /** Proposals to move a lesson or change weekly times, for this side */
  requestsWaiting: number;
  /** A tutor's trial requests still waiting for their answer */
  trialsWaiting: number;
}

export interface NavConfig {
  sections: Section[];
  starts: NavStart[];
  accountLinks: NavAccountLink[];
}

/**
 * What a signed-in person's menu holds (20 Dec 2026: 12–15 links before,
 * now 6–9 sections). Pure, so each role's menu is tested.
 */
export const buildNav = ({
  t,
  role,
  familyChild,
  chat,
  unread,
  requestsWaiting,
  trialsWaiting,
}: NavInput): NavConfig => {
  const isTutor = role === 'Tutor';
  const isParent = role === 'Parent';

  const requests: NavPage = {
    to: '/requests',
    label: t('NAVIGATION.REQUESTS'),
    badge: requestsWaiting,
    badgeLabel: t('SESSION_CHANGES.REQUESTS.WAITING_COUNT', {
      count: requestsWaiting,
    }),
  };
  const home: Section = {
    key: 'home',
    label: t('NAVIGATION.SECTION.HOME'),
    icon: isParent ? <FamilyRestroomRounded /> : <DashboardRounded />,
    // The family home's address starts the family's other pages
    pages: isParent
      ? [{ to: '/family', label: t('NAVIGATION.SECTION.HOME'), exact: true }]
      : [{ to: '/dashboard', label: t('NAVIGATION.SECTION.HOME') }],
  };
  const schoolwork: Section = {
    key: 'schoolwork',
    label: t('NAVIGATION.SECTION.SCHOOLWORK'),
    icon: <AssignmentRounded />,
    pages: [
      { to: '/homework', label: t('NAVIGATION.HOMEWORK') },
      { to: '/materials', label: t('NAVIGATION.MATERIALS') },
    ],
  };
  const messages: Section = {
    key: 'messages',
    label: t('NAVIGATION.MESSAGES'),
    icon: <ChatBubbleRounded />,
    pages: chat
      ? [
          {
            to: '/messages',
            label: t('NAVIGATION.MESSAGES'),
            badge: unread,
            badgeLabel: t('MESSAGES.UNREAD_COUNT', { count: unread }),
          },
        ]
      : [],
  };

  // A tutor's menu, by how often a page is opened: teaching first, then,
  // under a line, what is theirs (24 Dec 2026)
  if (isTutor) {
    const settings = {
      to: '/account_settings',
      label: t('HEADER.USER.SETTINGS'),
    };
    return {
      sections: withPages([
        home,
        {
          key: 'sessions',
          label: t('NAVIGATION.SESSIONS'),
          icon: <EventNoteRounded />,
          pages: [{ to: '/my_sessions', label: t('NAVIGATION.SESSIONS') }],
        },
        {
          key: 'students',
          label: t('NAVIGATION.MY_STUDENTS'),
          icon: <GroupsRounded />,
          pages: [{ to: '/my_students', label: t('NAVIGATION.MY_STUDENTS') }],
        },
        {
          key: 'requests',
          label: t('NAVIGATION.REQUESTS'),
          icon: <MoveToInboxRounded />,
          opensWaiting: true,
          pages: [
            { ...requests, label: t('NAVIGATION.TUTOR.SCHEDULE_REQUESTS') },
            {
              to: '/trial_requests',
              label: t('NAVIGATION.TRIAL_REQUESTS'),
              badge: trialsWaiting,
              badgeLabel: t('TRIAL_OFFERS.WAITING_COUNT', {
                count: trialsWaiting,
              }),
            },
          ],
        },
        messages,
        {
          ...schoolwork,
          pages: [
            ...schoolwork.pages,
            {
              to: '/assistant',
              label: t('NAVIGATION.SECTION.ASSISTANT'),
              tag: ASSISTANT_COMING_SOON
                ? t('NAVIGATION.TUTOR.COMING_SOON')
                : undefined,
            },
          ],
        },
        {
          key: 'availability',
          label: t('NAVIGATION.AVAILABILITY'),
          icon: <EditCalendarRounded />,
          startsGroup: true,
          pages: [
            { to: '/availability', label: t('NAVIGATION.TUTOR.OPEN_TIMES') },
            {
              to: '/availability/preferences',
              label: t('NAVIGATION.TUTOR.PREFERENCES'),
            },
          ],
        },
        SHOW_TUTOR_SALARY
          ? {
              key: 'salary',
              label: t('NAVIGATION.MY_SALARY'),
              icon: <PaymentsRounded />,
              pages: [{ to: '/my_salary', label: t('NAVIGATION.MY_SALARY') }],
            }
          : {
              key: 'rates',
              label: t('NAVIGATION.MY_RATES'),
              icon: <PaymentsRounded />,
              pages: [{ to: '/my_rates', label: t('NAVIGATION.MY_RATES') }],
            },
        {
          key: 'profile',
          label: t('HEADER.USER.PROFILE'),
          icon: <AccountCircleRounded />,
          pages: [
            { to: '/my_profile', label: t('HEADER.USER.PROFILE') },
            settings,
          ],
        },
      ]),
      // Tutors don't buy courses
      starts: [],
      accountLinks: [{ ...settings, icon: <SettingsRounded /> }],
    };
  }

  // Parents and students: the same shape, but a parent's requests (with the
  // trials our team is arranging) have their own place in the menu
  return {
    sections: withPages([
      home,
      {
        key: 'sessions',
        label: t('NAVIGATION.SECTION.SESSIONS'),
        icon: <EventNoteRounded />,
        pages: [
          { to: '/my_sessions', label: t('NAVIGATION.SECTION.SESSIONS') },
          { to: '/calendar', label: t('NAVIGATION.CALENDAR') },
          isParent
            ? { to: '/family/notes', label: t('NAVIGATION.SECTION.NOTES') }
            : requests,
        ],
      },
      {
        key: 'requests',
        label: t('NAVIGATION.REQUESTS'),
        icon: <MoveToInboxRounded />,
        pages: isParent ? [requests] : [],
      },
      schoolwork,
      {
        key: 'tutors',
        label: t('NAVIGATION.SECTION.TUTORS'),
        icon: <PeopleAltRounded />,
        pages: [
          { to: '/my_instructors', label: t('NAVIGATION.SECTION.TUTORS') },
        ],
      },
      {
        key: 'courses',
        label: t('NAVIGATION.SECTION.COURSES'),
        icon: <Inventory2Rounded />,
        pages: [
          { to: '/my_packages', label: t('NAVIGATION.SECTION.COURSES') },
          // A child in a family never pays: the parent does
          ...(familyChild
            ? []
            : [{ to: '/payments', label: t('NAVIGATION.PAYMENTS') }]),
        ],
      },
      messages,
    ]),
    starts: [
      {
        to: '/trial',
        icon: <CardGiftcardRounded />,
        title: t('NAVIGATION.NEW_COURSE.TRIAL_TITLE'),
        text: t('NAVIGATION.NEW_COURSE.TRIAL_TEXT'),
      },
      // A child asks the parent to buy
      ...(familyChild
        ? []
        : [
            {
              to: '/buy',
              icon: <AddShoppingCartRounded />,
              title: t('NAVIGATION.NEW_COURSE.BUY_TITLE'),
              text: t('NAVIGATION.NEW_COURSE.BUY_TEXT'),
            },
          ]),
    ],
    accountLinks: isParent
      ? [
          {
            to: '/family/settings',
            icon: <SettingsRounded />,
            label: t('HEADER.USER.SETTINGS'),
          },
        ]
      : [],
  };
};
