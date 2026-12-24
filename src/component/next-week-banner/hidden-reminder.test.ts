import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

describe('hiding the "open next week" reminder', () => {
  const store = new Map<string, string>();
  // A fresh copy each time, as after a page reload
  const load = async () => {
    vi.resetModules();
    return import('./hidden-reminder');
  };
  beforeEach(() => {
    store.clear();
    vi.stubGlobal('window', {
      localStorage: {
        getItem: (key: string) => store.get(key) ?? null,
        setItem: (key: string, value: string) => store.set(key, value),
      },
    });
  });
  afterEach(() => vi.unstubAllGlobals());

  it('hides that one, not the last reminder nor the next week', async () => {
    const { hideReminder, isReminderHidden } = await load();
    expect(isReminderHidden('4:2026-12-27:first')).toBe(false);
    hideReminder('4:2026-12-27:first');
    expect(isReminderHidden('4:2026-12-27:first')).toBe(true);
    expect(isReminderHidden('4:2026-12-27:last')).toBe(false);
    expect(isReminderHidden('4:2027-01-03:first')).toBe(false);
    // Another tutor on the same computer still sees theirs
    expect(isReminderHidden('9:2026-12-27:first')).toBe(false);
  });

  it('stays hidden after a reload', async () => {
    (await load()).hideReminder('4:2026-12-27:first');
    expect((await load()).isReminderHidden('4:2026-12-27:first')).toBe(true);
  });

  it('still hides when the browser refuses storage', async () => {
    vi.stubGlobal('window', {});
    const { hideReminder, isReminderHidden } = await load();
    hideReminder('4:2026-12-27:first');
    expect(isReminderHidden('4:2026-12-27:first')).toBe(true);
  });
});
