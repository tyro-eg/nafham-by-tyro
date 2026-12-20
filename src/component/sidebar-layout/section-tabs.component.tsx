import { FC } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';

import { NavPage, NavSection } from './nav-sections';

interface SectionTabsProps {
  section: NavSection;
  current: NavPage;
}

/**
 * The pages of one menu section, as tabs above the page: Sessions,
 * Calendar, Requests… Each tab is the page's own address, so links, the
 * back button and bookmarks work as before.
 */
const SectionTabs: FC<SectionTabsProps> = ({ section, current }) => {
  const { t } = useTranslation();
  return (
    <nav className="section-tabs" aria-label={section.label}>
      <div className="section-tabs__row">
        {section.pages.map((page) => {
          const isCurrent = page.to === current.to;
          const count = page.badge ?? 0;
          return (
            <Link
              key={page.to}
              to={page.to}
              aria-current={isCurrent ? 'page' : undefined}
              className={`section-tabs__tab${
                isCurrent ? ' section-tabs__tab--current' : ''
              }`}
            >
              {page.label}
              {count > 0 && (
                <span
                  className="section-tabs__badge"
                  aria-label={
                    page.badgeLabel ?? t('NAVIGATION.WAITING', { count })
                  }
                >
                  {count > 99 ? '99+' : count}
                </span>
              )}
            </Link>
          );
        })}
      </div>
    </nav>
  );
};

export default SectionTabs;
