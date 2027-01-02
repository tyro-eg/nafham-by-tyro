import { describe, expect, it, vi } from 'vitest';

import type { AppNotification } from '../../hooks/useNotifications';
import { watchForNews } from './watch';

const items = (...ids: number[]) =>
  ids.map((id) => ({ id }) as AppNotification);

/** A server holding these ids, and what was told of them */
const setUp = (...ids: number[]) => {
  const server = { ids, fails: false };
  const told: number[][] = [];
  const after = vi.fn(async (id: number) => {
    if (server.fails) throw new Error('offline');
    return items(...server.ids.filter((one) => one > id).reverse());
  });
  const check = watchForNews(after, (news) =>
    told.push(news.map((item) => item.id)),
  );
  return { server, told, after, check };
};

describe('watchForNews', () => {
  it('is quiet about what was waiting, then tells of each one once', async () => {
    const { server, told, after, check } = setUp(1, 2);
    await check(2);
    await check(2);
    expect(after).not.toHaveBeenCalled();
    server.ids.push(3, 4);
    await check(4);
    await check(4);
    expect(told).toEqual([[4, 3]]);
  });

  it('tells of the very first one somebody gets', async () => {
    const { server, told, check } = setUp();
    await check(0);
    server.ids.push(7);
    await check(7);
    expect(told).toEqual([[7]]);
  });

  it('asks again at the next check when asking failed', async () => {
    const { server, told, check } = setUp(1);
    await check(1);
    server.ids.push(2);
    server.fails = true;
    await check(2);
    server.fails = false;
    await check(2);
    expect(told).toEqual([[2]]);
  });

  it('does not tell twice of one that came while asking', async () => {
    const { server, told, check } = setUp(1);
    await check(1);
    server.ids.push(2, 3);
    await check(2);
    await check(3);
    expect(told).toEqual([[3, 2]]);
  });

  it('asks once at a time, and misses nothing meanwhile', async () => {
    const { server, told, after, check } = setUp(1);
    await check(1);
    server.ids.push(2);
    const first = check(2);
    server.ids.push(3);
    await check(3);
    await first;
    await check(3);
    expect(after).toHaveBeenCalledTimes(2);
    expect(told.flat().sort()).toEqual([2, 3]);
  });
});
