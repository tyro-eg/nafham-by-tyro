const KEY = 'nafham.hiddenReminder';

// Also kept in memory: a browser may refuse storage (private mode)
let hidden: string | null = null;

/** The reminder hidden last; a new week, or Saturday's last one, is new */
export const isReminderHidden = (reminder: string): boolean => {
  if (hidden === reminder) return true;
  try {
    return window.localStorage.getItem(KEY) === reminder;
  } catch {
    return false;
  }
};

export const hideReminder = (reminder: string) => {
  hidden = reminder;
  try {
    window.localStorage.setItem(KEY, reminder);
  } catch {
    // Hidden until the page reloads
  }
};
