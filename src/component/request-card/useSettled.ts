import { useEffect, useLayoutEffect, useRef, useState } from 'react';

import { mergeSettled, type Outcome, type Settled } from './settled';

/** Long enough to read the result and open it */
const SHOWN_MS = 3500;
/** The fold in request-card.styles.scss */
const FOLD_MS = 320;

/**
 * A waiting list whose answered cards show the result in place, then fold
 * away, instead of vanishing when the server drops them.
 */
export const useSettled = <T extends { id: number }>(list: T[]) => {
  const [settled, setSettled] = useState<Settled<T>[]>([]);
  const [gone, setGone] = useState<number[]>([]);
  const [answered, setAnswered] = useState<number[]>([]);
  const [news, setNews] = useState(0);
  const timers = useRef<number[]>([]);
  // Answers the server refused: the card stays with the reason, unless the
  // request is closed and leaves the list
  const refused = useRef(new Map<number, Settled<T>>());
  useEffect(() => () => timers.current.forEach(window.clearTimeout), []);

  const rows = mergeSettled(list, settled, gone);

  const show = (row: Settled<T>) => {
    const { id } = row.item;
    refused.current.delete(id);
    setAnswered((ids) => [...ids, id]);
    setNews((count) => count + 1);
    setSettled((was) => [...was, row]);
    timers.current.push(
      window.setTimeout(
        () =>
          setSettled((was) =>
            was.map((r) => (r.item.id === id ? { ...r, leaving: true } : r)),
          ),
        SHOWN_MS,
      ),
      window.setTimeout(() => {
        setGone((ids) => [...ids, id]);
        setSettled((was) => was.filter((r) => r.item.id !== id));
      }, SHOWN_MS + FOLD_MS),
    );
  };

  const placeOf = (item: T) => {
    const index = rows.findIndex((row) => row.item.id === item.id);
    return index < 0 ? rows.length : index;
  };

  const settle = (item: T, outcome: Outcome, result: string) =>
    show({ item, outcome, result, index: placeOf(item) });

  const refuse = (item: T, result: string) => {
    refused.current.set(item.id, {
      item,
      outcome: 'lost',
      result,
      index: placeOf(item),
    });
  };

  useLayoutEffect(() => {
    refused.current.forEach((row, id) => {
      if (!list.some((item) => item.id === id)) show(row);
    });
  });

  return {
    rows,
    /** Still to answer */
    waiting: rows.filter((row) => !row.outcome).length,
    settle,
    refuse,
    /** Answered since the answered list was last left */
    answered,
    /** Of those, not looked at yet: the badge on that tab */
    news,
    openAnswered: () => {
      setNews(0);
      setGone((ids) => [...ids, ...settled.map((row) => row.item.id)]);
      setSettled([]);
    },
    leaveAnswered: () => setAnswered([]),
  };
};

export type Waiting<T extends { id: number }> = ReturnType<
  typeof useSettled<T>
>;
