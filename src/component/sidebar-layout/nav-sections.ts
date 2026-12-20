/**
 * The signed-in menu, grouped (20 Dec 2026: "organize the nav bar in a less
 * cluttered way"). Each menu item is a section of one or more pages; a page
 * keeps its own address, and the pages of a section are tabs at the top of
 * each of them. So the menu stays short and every old link still works.
 */

/** One page of a section, shown as a tab when the section has several */
export interface NavPage {
  to: string;
  label: string;
  /** Things waiting on this page, shown as a count */
  badge?: number;
  /** What the count means, for screen readers */
  badgeLabel?: string;
  /** Only this exact address (a home page whose address starts others) */
  exact?: boolean;
}

/** One item of the menu */
export interface NavSection<Icon = unknown> {
  key: string;
  label: string;
  icon: Icon;
  pages: NavPage[];
}

/** How closely `pathname` is this page: 0 when it isn't, else the length */
export const pageMatch = (page: NavPage, pathname: string): number => {
  const path = pathname.replace(/\/+$/, '') || '/';
  if (path === page.to) return page.to.length + 1;
  if (page.exact) return 0;
  return path.startsWith(`${page.to}/`) ? page.to.length : 0;
};

/**
 * The section and page the address belongs to: the closest match wins, so
 * `/family/notes` is Sessions, not the family home at `/family`.
 */
export const findActive = <S extends NavSection>(
  sections: S[],
  pathname: string,
): { section: S; page: NavPage } | null => {
  let best: { section: S; page: NavPage } | null = null;
  let bestScore = 0;
  sections.forEach((section) => {
    section.pages.forEach((page) => {
      const score = pageMatch(page, pathname);
      if (score > bestScore) {
        bestScore = score;
        best = { section, page };
      }
    });
  });
  return best;
};

/** Everything waiting across a section's pages */
export const sectionBadge = (section: NavSection): number =>
  section.pages.reduce((sum, page) => sum + (page.badge ?? 0), 0);

/** Sections with no page left (a role or account without them) go */
export const withPages = <S extends NavSection>(sections: S[]): S[] =>
  sections.filter((section) => section.pages.length > 0);
