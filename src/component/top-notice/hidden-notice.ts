/** One hidden notice of each kind is remembered: the last one */
export type NoticeKind = 'week' | 'session';

const KEYS: Record<NoticeKind, string> = {
  week: 'nafham.hiddenReminder',
  session: 'nafham.hiddenSession',
};

// Also kept in memory: a browser may refuse storage (private mode)
const hidden = new Map<NoticeKind, string>();

/** Whether this very notice was hidden; anything new about it shows again */
export const isNoticeHidden = (kind: NoticeKind, id: string): boolean => {
  if (hidden.get(kind) === id) return true;
  try {
    return window.localStorage.getItem(KEYS[kind]) === id;
  } catch {
    return false;
  }
};

export const hideNotice = (kind: NoticeKind, id: string) => {
  hidden.set(kind, id);
  try {
    window.localStorage.setItem(KEYS[kind], id);
  } catch {
    // Hidden until the page reloads
  }
};
