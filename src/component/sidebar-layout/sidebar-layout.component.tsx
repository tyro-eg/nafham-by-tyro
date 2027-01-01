import { FC, ReactNode, useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Avatar, IconButton, Tooltip } from '@mui/material';
import {
  CloseRounded,
  ChevronLeftRounded,
  ChevronRightRounded,
  MenuRounded,
} from '@mui/icons-material';

import { useAppSelector } from '../../redux/store';
import { selectCurrentUser } from '../../redux/user/user.selectors';
import { useSignOut } from '../../hooks/useAuth';
import { useStreamChat } from '../../hooks/useStreamChat';
import { useTrialOffers } from '../../hooks/useTrial';
import { useRescheduleRequests } from '../../hooks/useSessionChanges';
import { useScheduleChangeRequests } from '../../hooks/useScheduleChanges';
import { inStaffView } from '../../lib/staff-view';
import { useRtlClass } from '../../assets/utils/utils';
import useDocumentDirection from '../i18next/useDocumentDirection';
import ChildSwitcher from '../../modules/family/child-switcher.component';
import logo from '../../assets/images/logo.png';

import AccountMenu from './account-menu.component';
import { buildNav } from './nav-config';
import NavBadge from './nav-badge.component';
import {
  findActive,
  sectionBadge,
  sectionLink,
  showsTabs,
} from './nav-sections';
import NewCourseMenu from './new-course-menu.component';
import SectionTabs from './section-tabs.component';
import './sidebar-layout.styles.scss';
import StaffBanner from '../staff-banner/staff-banner.component';
import NotificationBell from '../notifications/notification-bell.component';
import NotificationAlerts from '../notifications/notification-alerts.component';
import NextSessionBanner from '../next-session-banner/next-session-banner.component';
import NextWeekBanner from '../next-week-banner/next-week-banner.component';

const SIDEBAR_KEY = 'nafham.sidebar';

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
  const { t } = useTranslation();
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
  const { sections, starts, accountLinks } = buildNav({
    t,
    role: isTutor ? 'Tutor' : isParent ? 'Parent' : 'Student',
    familyChild: !isTutor && !isParent && !!currentUser.family_id,
    chat: !!chatClient,
    unread: unreadCount,
    requestsWaiting,
    trialsWaiting: trialOffers.data?.length ?? 0,
  });
  const active = findActive(sections, location.pathname);
  const hasStarts = starts.length > 0;
  const closeDrawer = () => setDrawerOpen(false);

  const homeLink = isParent ? '/family' : '/dashboard';
  const roleLabel = isTutor
    ? t('TUTOR_DASHBOARD.ROLE')
    : isParent
      ? t('FAMILY.ROLE')
      : t('DASHBOARD.ROLE');
  const initials = `${currentUser.first_name?.[0] || ''}${
    currentUser.last_name?.[0] || ''
  }`.toUpperCase();

  return (
    <div
      className={`side-layout ${rtlClass}${
        drawerOpen ? ' side-layout--open' : ''
      }${collapsed ? ' side-layout--collapsed' : ''}`}
    >
      {/* Our team looking at a tutor's account: the bell counts, and stays quiet */}
      {isTutor && !inStaffView() && <NotificationAlerts key={currentUser.id} />}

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
        <NotificationBell />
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
          <NotificationBell className="side-layout__bell" />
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
              const isActive = active?.section.key === section.key;
              return (
                <Link
                  key={section.key}
                  to={sectionLink(section)}
                  title={collapsed ? section.label : undefined}
                  onClick={closeDrawer}
                  aria-current={isActive ? 'page' : undefined}
                  className={`side-layout__link${
                    isActive ? ' side-layout__link--active' : ''
                  }${section.startsGroup ? ' side-layout__link--group' : ''}`}
                >
                  <span className="side-layout__icon" aria-hidden="true">
                    {section.icon}
                  </span>
                  <span className="side-layout__label">{section.label}</span>
                  <NavBadge
                    className="side-layout__badge"
                    count={sectionBadge(section)}
                    label={
                      section.pages.length === 1
                        ? section.pages[0].badgeLabel
                        : undefined
                    }
                  />
                </Link>
              );
            })}
          </nav>

          <NewCourseMenu
            starts={starts}
            collapsed={collapsed}
            onChoose={closeDrawer}
          />
        </div>

        <div
          className={`side-layout__footer${
            hasStarts ? ' side-layout__footer--joined' : ''
          }`}
        >
          <AccountMenu
            name={`${currentUser.first_name} ${currentUser.last_name}`}
            initials={initials}
            avatar={currentUser.avatar}
            role={roleLabel}
            links={accountLinks}
            onSignOut={() => signOutMutation.mutate()}
            onChoose={closeDrawer}
          />
        </div>
      </aside>

      <main className="side-layout__main">
        <StaffBanner />
        <NextSessionBanner />
        <NextWeekBanner />
        {active && showsTabs(active) && (
          <SectionTabs section={active.section} current={active.page} />
        )}
        {children}
      </main>
    </div>
  );
};

export default SidebarLayout;
