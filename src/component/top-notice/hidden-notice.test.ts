import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

describe('hiding a notice at the top', () => {
  const store = new Map<string, string>();
  // A fresh copy each time, as after a page reload
  const load = async () => {
    vi.resetModules();
    return import('./hidden-notice');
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
    const { hideNotice, isNoticeHidden } = await load();
    expect(isNoticeHidden('week', '4:2026-12-27:first')).toBe(false);
    hideNotice('week', '4:2026-12-27:first');
    expect(isNoticeHidden('week', '4:2026-12-27:first')).toBe(true);
    expect(isNoticeHidden('week', '4:2026-12-27:last')).toBe(false);
    expect(isNoticeHidden('week', '4:2027-01-03:first')).toBe(false);
    // Another tutor on the same computer still sees theirs
    expect(isNoticeHidden('week', '9:2026-12-27:first')).toBe(false);
  });

  it('keeps the two kinds apart', async () => {
    const { hideNotice, isNoticeHidden } = await load();
    hideNotice('week', '4:2026-12-27:first');
    hideNotice('session', '4:556:ahead');
    expect(isNoticeHidden('week', '4:2026-12-27:first')).toBe(true);
    expect(isNoticeHidden('session', '4:556:ahead')).toBe(true);
    // Back once the session can be opened
    expect(isNoticeHidden('session', '4:556:ready')).toBe(false);
  });

  it('stays hidden after a reload', async () => {
    (await load()).hideNotice('week', '4:2026-12-27:first');
    expect((await load()).isNoticeHidden('week', '4:2026-12-27:first')).toBe(
      true,
    );
  });

  it('still hides when the browser refuses storage', async () => {
    vi.stubGlobal('window', {});
    const { hideNotice, isNoticeHidden } = await load();
    hideNotice('week', '4:2026-12-27:first');
    expect(isNoticeHidden('week', '4:2026-12-27:first')).toBe(true);
  });
});
