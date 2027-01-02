/** The headings of the list: what is unread is "New", whatever its day */
export type Heading = 'NEW' | 'TODAY' | 'YESTERDAY' | 'THIS_WEEK' | 'EARLIER';

const DAY = 24 * 60 * 60 * 1000;
const midnight = (date: Date) =>
  new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();

export const headingOf = (
  item: { created_at: string; read_at: string | null },
  now: Date = new Date(),
): Heading => {
  if (!item.read_at) return 'NEW';
  const days = Math.round(
    (midnight(now) - midnight(new Date(item.created_at))) / DAY,
  );
  if (days <= 0) return 'TODAY';
  if (days === 1) return 'YESTERDAY';
  return days < 7 ? 'THIS_WEEK' : 'EARLIER';
};
