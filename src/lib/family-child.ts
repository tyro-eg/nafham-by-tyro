/**
 * Which child a parent is looking at: one child's id, or "all" for every
 * child at once. Stored per browser and sent on every request as the
 * X-Child-Id header, so the student pages serve that choice.
 */
const KEY = 'nafham.child';
const EVENT = 'nafham:child-changed';

export const ALL_CHILDREN = 'all';
export type ActiveChild = number | typeof ALL_CHILDREN;

export const getActiveChildId = (): ActiveChild | null => {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    return raw === ALL_CHILDREN ? ALL_CHILDREN : Number(raw);
  } catch {
    return null;
  }
};

export const setActiveChildId = (id: ActiveChild | null) => {
  try {
    if (id === null) localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, String(id));
  } catch {
    // storage unavailable: the header is simply not sent
  }
  window.dispatchEvent(new Event(EVENT));
};

export const onActiveChildChange = (listener: () => void) => {
  window.addEventListener(EVENT, listener);
  return () => window.removeEventListener(EVENT, listener);
};

/**
 * The pick to make for the parent, or null when theirs stands. An only child is
 * picked without asking; with several the parent starts on all of them; a
 * stale pick is replaced.
 */
export const pickChild = (
  children: { id: number }[] | undefined,
  childId: ActiveChild | null,
): ActiveChild | null => {
  if (!children?.length) return null;
  const valid =
    (childId === ALL_CHILDREN && children.length > 1) ||
    children.some((child) => child.id === childId);
  if (valid) return null;
  return children.length > 1 ? ALL_CHILDREN : children[0].id;
};

/** One colour per child, by their position in the family (sorted by name) */
export const CHILD_COLORS = [
  '#1792ba',
  '#6a52d6',
  '#0f9d8a',
  '#d6457a',
  '#b07800',
];
export const childColor = (index: number) =>
  CHILD_COLORS[index % CHILD_COLORS.length];

/** The child a package belongs to, with the package itself */
export const findChildPackage = <C extends { packages: { id: number }[] }>(
  children: C[] | undefined,
  packageId: number,
): { child: C; pkg: C['packages'][number] } | null => {
  for (const child of children ?? []) {
    const pkg = child.packages.find((p) => p.id === packageId);
    if (pkg) return { child, pkg };
  }
  return null;
};
