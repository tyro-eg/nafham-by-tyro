/**
 * What just happened to a request: the viewer's answer, or `lost` when the
 * answer came too late (expired, or another instructor was first)
 */
export type Outcome = 'accepted' | 'declined' | 'withdrawn' | 'lost';

export interface Row<T> {
  item: T;
  outcome?: Outcome;
  /** The line shown on the card */
  result?: string;
  /** Folding away */
  leaving?: boolean;
}

export interface Settled<T> extends Row<T> {
  /** Where it stood in the list */
  index: number;
}

/**
 * The waiting list with the ones just answered still in their place: the
 * server drops them at once, the page shows the result first. `gone` have
 * finished folding, so a late refresh can't bring them back.
 */
export const mergeSettled = <T extends { id: number }>(
  list: T[],
  settled: Settled<T>[],
  gone: number[] = [],
): Row<T>[] => {
  const away = new Set([...gone, ...settled.map((row) => row.item.id)]);
  const rows: Row<T>[] = list
    .filter((item) => !away.has(item.id))
    .map((item) => ({ item }));
  [...settled]
    .sort((a, b) => a.index - b.index)
    .forEach(({ index, ...row }) =>
      rows.splice(Math.min(index, rows.length), 0, row),
    );
  return rows;
};
