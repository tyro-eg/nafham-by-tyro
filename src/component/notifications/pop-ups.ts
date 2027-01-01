/**
 * Pop-ups on the computer, for when the site is open but not in front. The
 * browser asks the person first, and only after a click of theirs.
 */
import { useSyncExternalStore } from 'react';
import { claimOnce } from './this-browser';

const CHANGED = 'nafham-pop-ups';

export type PopUps = NotificationPermission | 'unsupported';

const state = (): PopUps =>
  typeof Notification === 'undefined' ? 'unsupported' : Notification.permission;

const subscribe = (changed: () => void) => {
  window.addEventListener(CHANGED, changed);
  window.addEventListener('focus', changed);
  return () => {
    window.removeEventListener(CHANGED, changed);
    window.removeEventListener('focus', changed);
  };
};

/** Whether pop-ups are on in this browser, kept up to date */
export const usePopUps = (): PopUps => useSyncExternalStore(subscribe, state);

const show = (
  title: string,
  body: string,
  tag: string,
  onOpen?: () => void,
) => {
  try {
    const popUp = new Notification(title, { body, tag });
    popUp.onclick = () => {
      window.focus();
      onOpen?.();
      popUp.close();
    };
  } catch {
    // Phones' browsers have the name but refuse this way of showing one
  }
};

/** `title` and `body` are the first one, so they see what it looks like */
export const turnOnPopUps = async (title: string, body: string) => {
  const answer = await Notification.requestPermission().catch(() => state());
  window.dispatchEvent(new Event(CHANGED));
  if (answer === 'granted') show(title, body, 'pop-ups-on');
};

/** One tab shows it, and only when the person is not looking at the site */
export const popUp = (
  title: string,
  body: string,
  key: string,
  onOpen?: () => void,
) => {
  if (state() !== 'granted') return;
  if (!document.hidden && document.hasFocus()) return;
  if (claimOnce(`pop-up:${key}`))
    show(title, body, `nafham-website-${key}`, onOpen);
};
