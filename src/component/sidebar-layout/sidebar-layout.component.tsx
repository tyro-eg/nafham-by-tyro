import { FC, Fragment, ReactNode, useEffect, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Avatar, IconButton, Tooltip } from '@mui/material';
import {
  AccountCircleRounded,
  AddShoppingCartRounded,
  AssignmentRounded,
  CloseRounded,
  ChevronLeftRounded,
  ChevronRightRounded,
  CardGiftcardRounded,
  DashboardRounded,
  EditCalendarRounded,
  CalendarMonthRounded,
  EventNoteRounded,
  GroupsRounded,
  Inventory2Rounded,
  LogoutRounded,
  MenuRounded,
  ChatBubbleRounded,
  PaymentsRounded,
  PeopleAltRounded,
  PersonSearchRounded,
  ManageAccountsRounded,
  AutoAwesomeRounded,
  FamilyRestroomRounded,
  MenuBookRounded,
  ReceiptLongRounded,
  EventRepeatRounded,
} from '@mui/icons-material';

import { useAppSelector } from '../../redux/store';
import { selectCurrentUser } from '../../redux/user/user.selectors';
import { useSignOut } from '../../hooks/useAuth';
import { useStreamChat } from '../../hooks/useStreamChat';
import { useTrialOffers } from '../../hooks/useTrial';
import { useRescheduleRequests } from '../../hooks/useSessionChanges';
import { useScheduleChangeRequests } from '../../hooks/useScheduleChanges';
import { useRtlClass } from '../../assets/utils/utils';
import LanguageSelector from '../i18next/LanguageSelector';
import ChildSwitcher from '../../modules/family/child-switcher.component';
import logo from '../../assets/images/logo.png';

import './sidebar-layout.styles.scss';
import StaffBanner from '../staff-banner/staff-banner.component';

const SIDEBAR_KEY = 'nafham.sidebar';

/** One link of the sidebar, with an optional count beside it */
interface NavItem {
  to: string;
  icon: JSX.Element;
  label: string;
  badge?: number;
  /** What the count means, for screen readers; unread messages otherwise */
  badgeLabel?: string;
  /** A small heading shown above the first item of each group */
  group?: string;
}

interface SidebarLayoutProps {
  children: ReactNode;
}

/**
 * App shell for signed-in users (students and tutors): the left sidebar
 * (right in Arabic) replaces the site header and holds the logo, the
 * role's navigation, the language switch and the account/logout block.
 * The language switch and the account block are always in view: the menu
 * scrolls above them when the window is not tall enough for all of it.
 * On small screens a slim top bar with a menu button slides the same
 * sidebar in as a drawer. Visitors get children unchanged.
 */
const SidebarLayout: FC<SidebarLayoutProps> = ({ children }) => {
  const { t } = useTranslation();
  const rtlClass = useRtlClass();
  const currentUser = useAppSelector(selectCurrentUser);
  const signOutMutation = useSignOut();
  const { client: chatClient, unreadCount } = useStreamChat();
  const location = useLocation();
  // A tutor's trial requests still waiting for their answer
  const trialOffers = useTrialOffers('pending', currentUser?.type === 'Tutor');
  // Proposals to move a lesson or change weekly times waiting for this side
  const inboxMoves = useRescheduleRequests('inbox', 'pending', !!currentUser);
  const inboxWeekly = useScheduleChangeRequests(
    'inbox',
    'pending',
    !!currentUser,
  );
  const requestsWaiting =
    (inboxMoves.data?.length ?? 0) + (inboxWeekly.data?.length ?? 0);
  const tutorTrialsWaiting = trialOffers.data?.length ?? 0;
  const requestsItem: NavItem = {
    to: '/requests',
    icon: <EventRepeatRounded />,
    label: t('NAVIGATION.REQUESTS'),
    badge: requestsWaiting,
    badgeLabel: t('SESSION_CHANGES.REQUESTS.WAITING_COUNT', {
      count: requestsWaiting,
    }),
  };
  const [drawerOpen, setDrawerOpen] = useState(false);
  // Desktop: the sidebar folds to a rail of icons, remembered per browser
  const [collapsed, setCollapsed] = useState(() => {
    try {
      return localStorage.getItem(SIDEBAR_KEY) === 'collapsed';
    } catch {
      return false;
    }
  });
  const toggleCollapsed = () => {
    setCollapsed((value) => {
      try {
        localStorage.setItem(SIDEBAR_KEY, value ? 'open' : 'collapsed');
      } catch {
        // storage unavailable: the choice lasts for this page
      }
      return !value;
    });
  };

  // Close the phone drawer whenever the page changes
  useEffect(() => {
    setDrawerOpen(false);
  }, [location.pathname]);

  // Close the drawer with Escape
  useEffect(() => {
    if (!drawerOpen) return undefined;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setDrawerOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [drawerOpen]);

  if (!currentUser) return <>{children}</>;

  const isTutor = currentUser.type === 'Tutor';
  const isParent = currentUser.type === 'Parent';

  // Shown to both roles once Stream Chat is configured
  // A parent, or an adult student, buys courses; a child asks the parent
  const buyItem: {
    to: string;
    icon: JSX.Element;
    label: string;
    badge?: number;
  }[] =
    isParent || (!isTutor && !currentUser.family_id)
      ? [
          {
            to: '/buy',
            icon: <AddShoppingCartRounded />,
            label: t('BUY.ENTRY'),
          },
        ]
      : [];

  const messagesItem = chatClient
    ? [
        {
          to: '/messages',
          icon: <ChatBubbleRounded />,
          label: t('NAVIGATION.MESSAGES'),
          badge: unreadCount,
        },
      ]
    : [];

  // Tutors: the dashboard first, then four small groups (19 Nov 2026: 13
  // loose links before), like the parent's menu
  const teaching = t('NAVIGATION.GROUP_TEACHING');
  const studentsGroup = t('NAVIGATION.GROUP_STUDENTS');
  const you = t('NAVIGATION.GROUP_YOU');
  const tutorItems: NavItem[] = [
    {
      to: '/dashboard',
      icon: <DashboardRounded />,
      label: t('NAVIGATION.DASHBOARD'),
    },
    {
      to: '/my_sessions',
      icon: <EventNoteRounded />,
      label: t('NAVIGATION.SESSIONS'),
      group: teaching,
    },
    // Its own page again, like staging (9 Dec 2026)
    {
      to: '/calendar',
      icon: <CalendarMonthRounded />,
      label: t('NAVIGATION.CALENDAR'),
      group: teaching,
    },
    {
      to: '/availability',
      icon: <EditCalendarRounded />,
      label: t('NAVIGATION.AVAILABILITY'),
      group: teaching,
    },
    {
      to: '/homework',
      icon: <AssignmentRounded />,
      label: t('NAVIGATION.HOMEWORK'),
      group: teaching,
    },
    {
      to: '/assistant',
      icon: <AutoAwesomeRounded />,
      label: t('NAVIGATION.ASSISTANT'),
      group: teaching,
    },
    {
      to: '/my_students',
      icon: <GroupsRounded />,
      label: t('NAVIGATION.MY_STUDENTS'),
      group: studentsGroup,
    },
    // Free trials joined Requests (23 Nov 2026): one count for everything
    // waiting for the tutor's answer
    {
      ...requestsItem,
      badge: requestsWaiting + tutorTrialsWaiting,
      badgeLabel: t('SESSION_CHANGES.REQUESTS.WAITING_COUNT', {
        count: requestsWaiting + tutorTrialsWaiting,
      }),
      group: studentsGroup,
    },
    ...messagesItem.map((item) => ({ ...item, group: studentsGroup })),
    // My Packages joined My Students; salary and profile share "You"
    {
      to: '/my_salary',
      icon: <PaymentsRounded />,
      label: t('NAVIGATION.MY_SALARY'),
      group: you,
    },
    {
      to: `/profile/${currentUser.id}`,
      icon: <AccountCircleRounded />,
      label: t('HEADER.USER.PROFILE'),
      group: you,
    },
  ];

  const studentItems: NavItem[] = [
    {
      to: '/dashboard',
      icon: <DashboardRounded />,
      label: t('NAVIGATION.DASHBOARD'),
    },
    {
      to: '/my_instructors',
      icon: <PeopleAltRounded />,
      label: t('NAVIGATION.MY_INSTRUCTORS'),
    },
    {
      to: '/trial',
      icon: <CardGiftcardRounded />,
      label: t('NAVIGATION.FREE_TRIAL'),
    },
    ...buyItem,
    {
      to: '/my_sessions',
      icon: <EventNoteRounded />,
      label: t('NAVIGATION.SESSIONS'),
    },
    // Its own page again, like staging (9 Dec 2026)
    {
      to: '/calendar',
      icon: <CalendarMonthRounded />,
      label: t('NAVIGATION.CALENDAR'),
    },
    requestsItem,
    {
      to: '/homework',
      icon: <AssignmentRounded />,
      label: t('NAVIGATION.HOMEWORK'),
    },
    ...messagesItem,
    {
      to: '/my_packages',
      icon: <Inventory2Rounded />,
      label: t('NAVIGATION.PACKAGES'),
    },
    // A child in a family never pays: the parent does, from their own account
    ...(currentUser?.family_id
      ? []
      : [
          {
            to: '/payments',
            icon: <ReceiptLongRounded />,
            label: t('NAVIGATION.PAYMENTS'),
          },
        ]),
  ];

  // Parents: the family home first, then three small groups (19 Nov 2026:
  // 13 loose links before). Free trial and buying sit in the footer.
  const learning = t('NAVIGATION.GROUP_LEARNING');
  const money = t('NAVIGATION.GROUP_MONEY');
  const help = t('NAVIGATION.GROUP_HELP');
  const parentItems: NavItem[] = [
    {
      to: '/family',
      icon: <FamilyRestroomRounded />,
      label: t('NAVIGATION.FAMILY'),
    },
    {
      to: '/my_sessions',
      icon: <EventNoteRounded />,
      label: t('NAVIGATION.SESSIONS'),
      group: learning,
    },
    // Its own page again, like staging (9 Dec 2026)
    {
      to: '/calendar',
      icon: <CalendarMonthRounded />,
      label: t('NAVIGATION.CALENDAR'),
      group: learning,
    },
    {
      to: '/homework',
      icon: <AssignmentRounded />,
      label: t('NAVIGATION.HOMEWORK'),
      group: learning,
    },
    {
      to: '/family/notes',
      icon: <MenuBookRounded />,
      label: t('NAVIGATION.NOTES'),
      group: learning,
    },
    {
      to: '/my_instructors',
      icon: <PeopleAltRounded />,
      label: t('NAVIGATION.MY_INSTRUCTORS'),
      group: learning,
    },
    {
      to: '/my_packages',
      icon: <Inventory2Rounded />,
      label: t('NAVIGATION.PACKAGES'),
      group: money,
    },
    { ...requestsItem, group: help },
    ...messagesItem.map((item) => ({ ...item, group: help })),
    // Details, children and payments on one page (19 Nov 2026)
    {
      to: '/account',
      icon: <ManageAccountsRounded />,
      label: t('NAVIGATION.ACCOUNT'),
      group: help,
    },
  ];
  // A parent's two ways to start something new, under the menu
  const parentStarts: NavItem[] = isParent
    ? [
        {
          to: '/trial',
          icon: <CardGiftcardRounded />,
          label: t('NAVIGATION.FREE_TRIAL'),
        },
        ...buyItem,
      ]
    : [];

  const items = isTutor ? tutorItems : isParent ? parentItems : studentItems;
  // Links under the menu: a parent's two starts, a student's tutor search
  const hasStarts = parentStarts.length > 0 || (!isTutor && !isParent);
  const homeLink = isParent ? '/family' : '/dashboard';
  const accountLink = isTutor
    ? `/profile/${currentUser.id}`
    : isParent
      ? '/account'
      : '/dashboard';
  const roleLabel = isTutor
    ? t('TUTOR_DASHBOARD.ROLE')
    : isParent
      ? t('FAMILY.ROLE')
      : t('DASHBOARD.ROLE');

  const initials = `${currentUser.first_name?.[0] || ''}${
    currentUser.last_name?.[0] || ''
  }`.toUpperCase();

  const logout = (
    <Tooltip title={t('HEADER.USER.LOGOUT')}>
      <IconButton
        className="side-layout__logout"
        onClick={() => signOutMutation.mutate()}
        aria-label={t('HEADER.USER.LOGOUT')}
      >
        <LogoutRounded />
      </IconButton>
    </Tooltip>
  );

  return (
    <div
      className={`side-layout ${rtlClass}${
        drawerOpen ? ' side-layout--open' : ''
      }${collapsed ? ' side-layout--collapsed' : ''}`}
    >
      {/* Small screens: top bar that opens the sidebar as a drawer */}
      <header className="side-layout__topbar">
        <IconButton
          className="side-layout__menu"
          onClick={() => setDrawerOpen(true)}
          aria-label={t('NAVIGATION.OPEN_MENU')}
          aria-expanded={drawerOpen}
          aria-controls="app-sidebar"
        >
          <MenuRounded />
        </IconButton>
        <Link to={homeLink} className="side-layout__logo">
          <img src={logo} alt="Nafham by Tyro" />
        </Link>
        <Avatar
          src={currentUser.avatar}
          alt={currentUser.first_name}
          className="side-layout__topbar-avatar"
        >
          {initials}
        </Avatar>
      </header>

      <div
        className="side-layout__overlay"
        onClick={() => setDrawerOpen(false)}
        aria-hidden="true"
      />

      <aside className="side-layout__sidebar" id="app-sidebar">
        <div className="side-layout__brand">
          <Link to={homeLink} className="side-layout__logo">
            <img src={logo} alt="Nafham by Tyro" />
          </Link>
          <IconButton
            className="side-layout__close"
            onClick={() => setDrawerOpen(false)}
            aria-label={t('NAVIGATION.CLOSE_MENU')}
          >
            <CloseRounded />
          </IconButton>
          <Tooltip
            title={
              collapsed ? t('NAVIGATION.EXPAND') : t('NAVIGATION.COLLAPSE')
            }
          >
            <IconButton
              className="side-layout__collapse"
              onClick={toggleCollapsed}
              aria-label={
                collapsed ? t('NAVIGATION.EXPAND') : t('NAVIGATION.COLLAPSE')
              }
              aria-expanded={!collapsed}
            >
              {collapsed ? (
                <ChevronRightRounded className="side-layout__flip" />
              ) : (
                <ChevronLeftRounded className="side-layout__flip" />
              )}
            </IconButton>
          </Tooltip>
        </div>

        {isParent && (
          <div className="side-layout__child-switcher">
            <ChildSwitcher />
          </div>
        )}

        {/* What scrolls when the window is short; the footer stays put */}
        <div className="side-layout__scroll">
          <nav className="side-layout__nav" aria-label={t('NAVIGATION.MENU')}>
            {items.map((item, index) => (
              <Fragment key={item.to}>
                {item.group && item.group !== items[index - 1]?.group && (
                  <p className="side-layout__group" aria-hidden="true">
                    {item.group}
                  </p>
                )}
                <NavLink
                  key={item.to}
                  to={item.to}
                  title={collapsed ? item.label : undefined}
                  onClick={() => setDrawerOpen(false)}
                  className={({ isActive }) =>
                    `side-layout__link${
                      isActive ? ' side-layout__link--active' : ''
                    }`
                  }
                >
                  <span className="side-layout__icon" aria-hidden="true">
                    {item.icon}
                  </span>
                  <span className="side-layout__label">{item.label}</span>
                  {!!item.badge && item.badge > 0 && (
                    <span
                      className="side-layout__badge"
                      aria-label={
                        item.badgeLabel ??
                        t('MESSAGES.UNREAD_COUNT', { count: item.badge })
                      }
                    >
                      {item.badge > 99 ? '99+' : item.badge}
                    </span>
                  )}
                </NavLink>
              </Fragment>
            ))}
          </nav>

          {hasStarts && (
            <div className="side-layout__starts">
              {parentStarts.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  title={collapsed ? item.label : undefined}
                  onClick={() => setDrawerOpen(false)}
                  className={({ isActive }) =>
                    `side-layout__browse${
                      isActive ? ' side-layout__browse--active' : ''
                    }`
                  }
                >
                  {item.icon}
                  <span>{item.label}</span>
                </NavLink>
              ))}
              {!isTutor && !isParent && (
                <NavLink
                  to="/home"
                  onClick={() => setDrawerOpen(false)}
                  className={({ isActive }) =>
                    `side-layout__browse${
                      isActive ? ' side-layout__browse--active' : ''
                    }`
                  }
                >
                  <PersonSearchRounded aria-hidden="true" />
                  {t('NAVIGATION.BROWSE_INSTRUCTORS')}
                </NavLink>
              )}
            </div>
          )}
        </div>

        <div
          className={`side-layout__footer${
            hasStarts ? ' side-layout__footer--joined' : ''
          }`}
        >
          <div className="side-layout__language">
            <LanguageSelector />
          </div>
          <div className="side-layout__account">
            <Link to={accountLink} className="side-layout__account-link">
              <Avatar
                src={currentUser.avatar}
                alt={currentUser.first_name}
                className="side-layout__avatar"
              >
                {initials}
              </Avatar>
              <span className="side-layout__who">
                <span className="side-layout__name">
                  {currentUser.first_name} {currentUser.last_name}
                </span>
                <span className="side-layout__role">{roleLabel}</span>
              </span>
            </Link>
            {logout}
          </div>
        </div>
      </aside>

      <main className="side-layout__main">
        <StaffBanner />
        {children}
      </main>
    </div>
  );
};

export default SidebarLayout;
