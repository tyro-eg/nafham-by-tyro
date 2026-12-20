import { FC, ReactNode, useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  Avatar,
  Divider,
  IconButton,
  ListItemIcon,
  ListItemText,
  Menu,
  MenuItem,
  Tooltip,
} from '@mui/material';
import {
  AccountCircleRounded,
  AddRounded,
  AddShoppingCartRounded,
  AssignmentRounded,
  CloseRounded,
  ChevronLeftRounded,
  ChevronRightRounded,
  CardGiftcardRounded,
  DashboardRounded,
  EventNoteRounded,
  GroupsRounded,
  Inventory2Rounded,
  LogoutRounded,
  MenuRounded,
  ChatBubbleRounded,
  PaymentsRounded,
  PeopleAltRounded,
  SettingsRounded,
  AutoAwesomeRounded,
  FamilyRestroomRounded,
  LanguageRounded,
  UnfoldMoreRounded,
} from '@mui/icons-material';

import { useAppSelector } from '../../redux/store';
import { selectCurrentUser } from '../../redux/user/user.selectors';
import { useSignOut } from '../../hooks/useAuth';
import { useStreamChat } from '../../hooks/useStreamChat';
import { useTrialOffers } from '../../hooks/useTrial';
import { useRescheduleRequests } from '../../hooks/useSessionChanges';
import { useScheduleChangeRequests } from '../../hooks/useScheduleChanges';
import { useRtlClass } from '../../assets/utils/utils';
import useDocumentDirection from '../i18next/useDocumentDirection';
import ChildSwitcher from '../../modules/family/child-switcher.component';
import logo from '../../assets/images/logo.png';

import {
  findActive,
  NavPage,
  NavSection,
  pageMatch,
  sectionBadge,
  withPages,
} from './nav-sections';
import SectionTabs from './section-tabs.component';
import './sidebar-layout.styles.scss';
import StaffBanner from '../staff-banner/staff-banner.component';
import NextWeekBanner from '../next-week-banner/next-week-banner.component';

const SIDEBAR_KEY = 'nafham.sidebar';

type Section = NavSection<JSX.Element>;

interface SidebarLayoutProps {
  children: ReactNode;
}

/**
 * App shell for signed-in users (students and tutors): the left sidebar
 * (right in Arabic) replaces the site header and holds the logo, the
 * role's menu (a few sections, see nav-sections.ts), one button to start a
 * new course, and the account button, whose menu has the profile, settings,
 * language and log out. The account button is always in view: the menu
 * scrolls above it when the window is not tall enough for all of it.
 * On small screens a slim top bar with a menu button slides the same
 * sidebar in as a drawer. Visitors get children unchanged.
 */
const SidebarLayout: FC<SidebarLayoutProps> = ({ children }) => {
  const { t, i18n } = useTranslation();
  // The language is switched from the account menu
  useDocumentDirection();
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
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [accountAnchor, setAccountAnchor] = useState<HTMLElement | null>(null);
  const [startAnchor, setStartAnchor] = useState<HTMLElement | null>(null);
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
  // A child in a family never pays or buys: the parent does
  const isFamilyChild = !isTutor && !isParent && !!currentUser.family_id;

  const requestsPage: NavPage = {
    to: '/requests',
    label: t('NAVIGATION.REQUESTS'),
    badge: requestsWaiting,
    badgeLabel: t('SESSION_CHANGES.REQUESTS.WAITING_COUNT', {
      count: requestsWaiting,
    }),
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
    pages: chatClient
      ? [
          {
            to: '/messages',
            label: t('NAVIGATION.MESSAGES'),
            badge: unreadCount,
            badgeLabel: t('MESSAGES.UNREAD_COUNT', { count: unreadCount }),
          },
        ]
      : [],
  };

  // Tutors: 15 links before (20 Dec 2026), now 7
  const tutorSections: Section[] = [
    {
      key: 'home',
      label: t('NAVIGATION.SECTION.HOME'),
      icon: <DashboardRounded />,
      pages: [{ to: '/dashboard', label: t('NAVIGATION.SECTION.HOME') }],
    },
    {
      key: 'schedule',
      label: t('NAVIGATION.SECTION.SCHEDULE'),
      icon: <EventNoteRounded />,
      pages: [
        { to: '/my_sessions', label: t('NAVIGATION.SECTION.SESSIONS') },
        { to: '/calendar', label: t('NAVIGATION.CALENDAR') },
        { to: '/availability', label: t('NAVIGATION.AVAILABILITY') },
        requestsPage,
      ],
    },
    {
      key: 'students',
      label: t('NAVIGATION.SECTION.STUDENTS'),
      icon: <GroupsRounded />,
      pages: [
        { to: '/my_students', label: t('NAVIGATION.SECTION.STUDENTS') },
        {
          to: '/trial_requests',
          label: t('NAVIGATION.TRIAL_REQUESTS'),
          badge: trialOffers.data?.length ?? 0,
          badgeLabel: t('TRIAL_OFFERS.WAITING_COUNT', {
            count: trialOffers.data?.length ?? 0,
          }),
        },
        { to: '/my_packages', label: t('NAVIGATION.SECTION.COURSES') },
      ],
    },
    schoolwork,
    {
      key: 'assistant',
      label: t('NAVIGATION.SECTION.ASSISTANT'),
      icon: <AutoAwesomeRounded />,
      pages: [{ to: '/assistant', label: t('NAVIGATION.SECTION.ASSISTANT') }],
    },
    messages,
    {
      key: 'salary',
      label: t('NAVIGATION.MY_SALARY'),
      icon: <PaymentsRounded />,
      pages: [{ to: '/my_salary', label: t('NAVIGATION.MY_SALARY') }],
    },
  ];

  // Parents (12 links in three groups before) and students: the same 6
  const homeSection: Section = isParent
    ? {
        key: 'home',
        label: t('NAVIGATION.SECTION.HOME'),
        icon: <FamilyRestroomRounded />,
        pages: [
          { to: '/family', label: t('NAVIGATION.SECTION.HOME'), exact: true },
        ],
      }
    : {
        key: 'home',
        label: t('NAVIGATION.SECTION.HOME'),
        icon: <DashboardRounded />,
        pages: [{ to: '/dashboard', label: t('NAVIGATION.SECTION.HOME') }],
      };
  const learnerSections: Section[] = [
    homeSection,
    {
      key: 'sessions',
      label: t('NAVIGATION.SECTION.SESSIONS'),
      icon: <EventNoteRounded />,
      pages: [
        { to: '/my_sessions', label: t('NAVIGATION.SECTION.SESSIONS') },
        { to: '/calendar', label: t('NAVIGATION.CALENDAR') },
        requestsPage,
        ...(isParent
          ? [{ to: '/family/notes', label: t('NAVIGATION.SECTION.NOTES') }]
          : []),
      ],
    },
    schoolwork,
    {
      key: 'tutors',
      label: t('NAVIGATION.SECTION.TUTORS'),
      icon: <PeopleAltRounded />,
      pages: [{ to: '/my_instructors', label: t('NAVIGATION.SECTION.TUTORS') }],
    },
    {
      key: 'courses',
      label: t('NAVIGATION.SECTION.COURSES'),
      icon: <Inventory2Rounded />,
      pages: [
        { to: '/my_packages', label: t('NAVIGATION.SECTION.COURSES') },
        ...(isFamilyChild
          ? []
          : [{ to: '/payments', label: t('NAVIGATION.PAYMENTS') }]),
      ],
    },
    messages,
  ];

  const sections = withPages(isTutor ? tutorSections : learnerSections);
  const active = findActive(sections, location.pathname);

  // One button for starting something new, which then asks how
  const starts = isTutor
    ? []
    : [
        {
          to: '/trial',
          icon: <CardGiftcardRounded />,
          title: t('NAVIGATION.NEW_COURSE.TRIAL_TITLE'),
          text: t('NAVIGATION.NEW_COURSE.TRIAL_TEXT'),
        },
        ...(isFamilyChild
          ? []
          : [
              {
                to: '/buy',
                icon: <AddShoppingCartRounded />,
                title: t('NAVIGATION.NEW_COURSE.BUY_TITLE'),
                text: t('NAVIGATION.NEW_COURSE.BUY_TEXT'),
              },
            ]),
      ];
  const hasStarts = starts.length > 0;
  const startActive = starts.some(
    (s) => pageMatch({ to: s.to, label: s.title }, location.pathname) > 0,
  );

  const homeLink = isParent ? '/family' : '/dashboard';
  const roleLabel = isTutor
    ? t('TUTOR_DASHBOARD.ROLE')
    : isParent
      ? t('FAMILY.ROLE')
      : t('DASHBOARD.ROLE');

  const initials = `${currentUser.first_name?.[0] || ''}${
    currentUser.last_name?.[0] || ''
  }`.toUpperCase();

  // The account menu: profile, settings, language and log out
  const accountLinks = [
    ...(isTutor
      ? [
          {
            to: `/profile/${currentUser.id}`,
            icon: <AccountCircleRounded />,
            label: t('HEADER.USER.PROFILE'),
          },
          {
            to: '/account_settings',
            icon: <SettingsRounded />,
            label: t('HEADER.USER.SETTINGS'),
          },
        ]
      : []),
    ...(isParent
      ? [
          {
            to: '/family/settings',
            icon: <SettingsRounded />,
            label: t('HEADER.USER.SETTINGS'),
          },
        ]
      : []),
  ];
  const otherLanguage = i18n.language === 'ar' ? 'en' : 'ar';
  const closeMenus = () => {
    setAccountAnchor(null);
    setStartAnchor(null);
    setDrawerOpen(false);
  };

  const badgeOf = (count: number, label: string | undefined) =>
    count > 0 ? (
      <span
        className="side-layout__badge"
        aria-label={label ?? t('NAVIGATION.WAITING', { count })}
      >
        {count > 99 ? '99+' : count}
      </span>
    ) : null;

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
            {sections.map((section) => {
              const count = sectionBadge(section);
              const isActive = active?.section.key === section.key;
              return (
                <Link
                  key={section.key}
                  to={section.pages[0].to}
                  title={collapsed ? section.label : undefined}
                  onClick={() => setDrawerOpen(false)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`side-layout__link${
                    isActive ? ' side-layout__link--active' : ''
                  }`}
                >
                  <span className="side-layout__icon" aria-hidden="true">
                    {section.icon}
                  </span>
                  <span className="side-layout__label">{section.label}</span>
                  {badgeOf(
                    count,
                    section.pages.length === 1
                      ? section.pages[0].badgeLabel
                      : undefined,
                  )}
                </Link>
              );
            })}
          </nav>

          {hasStarts && (
            <div className="side-layout__starts">
              <button
                type="button"
                title={
                  collapsed ? t('NAVIGATION.NEW_COURSE.BUTTON') : undefined
                }
                aria-haspopup="menu"
                aria-expanded={!!startAnchor}
                onClick={(e) => setStartAnchor(e.currentTarget)}
                className={`side-layout__browse side-layout__new${
                  startActive ? ' side-layout__browse--active' : ''
                }`}
              >
                <AddRounded />
                <span>{t('NAVIGATION.NEW_COURSE.BUTTON')}</span>
              </button>
              <Menu
                anchorEl={startAnchor}
                open={!!startAnchor}
                onClose={() => setStartAnchor(null)}
                anchorOrigin={{ vertical: 'top', horizontal: 'center' }}
                transformOrigin={{ vertical: 'bottom', horizontal: 'center' }}
                slotProps={{ paper: { className: 'side-layout__popup' } }}
              >
                {starts.map((item) => (
                  <MenuItem
                    key={item.to}
                    component={Link}
                    to={item.to}
                    onClick={closeMenus}
                    className="side-layout__popup-item"
                  >
                    <ListItemIcon>{item.icon}</ListItemIcon>
                    <ListItemText primary={item.title} secondary={item.text} />
                  </MenuItem>
                ))}
              </Menu>
            </div>
          )}
        </div>

        <div
          className={`side-layout__footer${
            hasStarts ? ' side-layout__footer--joined' : ''
          }`}
        >
          <div className="side-layout__account">
            <button
              type="button"
              className="side-layout__account-link"
              aria-label={t('NAVIGATION.ACCOUNT_MENU')}
              aria-haspopup="menu"
              aria-expanded={!!accountAnchor}
              onClick={(e) => setAccountAnchor(e.currentTarget)}
            >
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
              <UnfoldMoreRounded className="side-layout__more" />
            </button>
            <Menu
              anchorEl={accountAnchor}
              open={!!accountAnchor}
              onClose={() => setAccountAnchor(null)}
              anchorOrigin={{ vertical: 'top', horizontal: 'center' }}
              transformOrigin={{ vertical: 'bottom', horizontal: 'center' }}
              slotProps={{ paper: { className: 'side-layout__popup' } }}
            >
              {accountLinks.map((item) => (
                <MenuItem
                  key={item.to}
                  component={Link}
                  to={item.to}
                  onClick={closeMenus}
                  className="side-layout__popup-item"
                >
                  <ListItemIcon>{item.icon}</ListItemIcon>
                  <ListItemText primary={item.label} />
                </MenuItem>
              ))}
              <MenuItem
                onClick={() => {
                  i18n.changeLanguage(otherLanguage);
                  setAccountAnchor(null);
                }}
                className="side-layout__popup-item"
                lang={otherLanguage}
              >
                <ListItemIcon>
                  <LanguageRounded />
                </ListItemIcon>
                <ListItemText
                  primary={otherLanguage === 'ar' ? 'العربية' : 'English'}
                />
              </MenuItem>
              <Divider />
              <MenuItem
                onClick={() => {
                  setAccountAnchor(null);
                  signOutMutation.mutate();
                }}
                className="side-layout__popup-item side-layout__popup-item--out"
              >
                <ListItemIcon>
                  <LogoutRounded className="side-layout__flip" />
                </ListItemIcon>
                <ListItemText primary={t('HEADER.USER.LOGOUT')} />
              </MenuItem>
            </Menu>
          </div>
        </div>
      </aside>

      <main className="side-layout__main">
        <StaffBanner />
        <NextWeekBanner />
        {active && active.section.pages.length > 1 && (
          <SectionTabs section={active.section} current={active.page} />
        )}
        {children}
      </main>
    </div>
  );
};

export default SidebarLayout;
