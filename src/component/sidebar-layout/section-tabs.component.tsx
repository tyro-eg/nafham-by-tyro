import { FC } from 'react';
import { Link } from 'react-router-dom';

import NavBadge from './nav-badge.component';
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
  return (
    <nav className="section-tabs" aria-label={section.label}>
      <div className="section-tabs__row">
        {section.pages.map((page) => {
          const isCurrent = page.to === current.to;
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
              {page.tag && (
                <span className="section-tabs__tag">{page.tag}</span>
              )}
              <NavBadge
                className="section-tabs__badge"
                count={page.badge ?? 0}
                label={page.badgeLabel}
              />
            </Link>
          );
        })}
      </div>
    </nav>
  );
};

export default SectionTabs;
