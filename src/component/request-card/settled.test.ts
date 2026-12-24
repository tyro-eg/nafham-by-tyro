import { describe, expect, it } from 'vitest';

import { mergeSettled } from './settled';

const item = (id: number) => ({ id });
const ids = (rows: { item: { id: number } }[]) => rows.map((r) => r.item.id);

describe('requests just answered', () => {
  it('stay in their place with the result, though the server dropped them', () => {
    const rows = mergeSettled(
      [item(1), item(3)],
      [{ item: item(2), index: 1, outcome: 'accepted' }],
    );
    expect(ids(rows)).toEqual([1, 2, 3]);
    expect(rows.map((r) => r.outcome)).toEqual([
      undefined,
      'accepted',
      undefined,
    ]);
  });

  it('show once while the list still has them', () => {
    const rows = mergeSettled(
      [item(1), item(2)],
      [{ item: item(1), index: 0, outcome: 'declined' }],
    );
    expect(ids(rows)).toEqual([1, 2]);
    expect(rows[0].outcome).toBe('declined');
  });

  it('two answered in a row, and the last one left', () => {
    expect(
      ids(
        mergeSettled(
          [],
          [
            { item: item(5), index: 1, outcome: 'accepted' },
            { item: item(4), index: 0, outcome: 'accepted' },
          ],
        ),
      ),
    ).toEqual([4, 5]);
  });

  it('never come back once folded away', () => {
    expect(ids(mergeSettled([item(1), item(2)], [], [1]))).toEqual([2]);
  });
});
