import { describe, expect, it } from 'vitest';
import { pauseResult } from './pause-result';

const pause = {
  status: 'cancelled' as const,
  hold_mode: 'kept' as const,
  cancelled_session_ids: [1, 2],
  rebooked_times: ['2027-01-03T11:00:00Z', '2027-01-04T15:00:00Z'],
  unbooked_times: [] as string[],
};

const before = new Date('2027-01-01T00:00:00Z');

describe('pauseResult', () => {
  it('names the sessions that came back', () => {
    expect(pauseResult(pause, before)).toEqual([
      { key: 'BACK', times: pause.rebooked_times, more: 0, ahead: true },
    ]);
  });

  it('says apart what came back and what did not', () => {
    const [first, second] = pause.rebooked_times;
    expect(
      pauseResult({
        ...pause,
        rebooked_times: [first],
        unbooked_times: [second],
      }).map((line) => line.key),
    ).toEqual(['BACK', 'NOT_BACK']);
  });

  it('says nothing changes when the pause had taken no session', () => {
    expect(
      pauseResult({
        ...pause,
        cancelled_session_ids: [],
        rebooked_times: [],
      }),
    ).toEqual([{ key: 'UNCHANGED' }]);
  });

  it('names a few and counts the rest', () => {
    const times = Array.from({ length: 30 }, (_, i) => `t${i}`);
    expect(
      pauseResult({ ...pause, status: 'ended', rebooked_times: times }),
    ).toEqual([
      { key: 'BACK', times: times.slice(0, 4), more: 26, ahead: false },
    ]);
  });

  it('asks for new times after a long pause that gave nothing back', () => {
    expect(
      pauseResult({
        ...pause,
        status: 'ended',
        hold_mode: 'released',
        rebooked_times: [],
      }),
    ).toEqual([{ key: 'NEW_TIMES' }]);
  });

  it('has nothing left to do about times that have passed', () => {
    const lost = {
      ...pause,
      rebooked_times: [],
      unbooked_times: pause.rebooked_times,
    };
    const between = new Date('2027-01-03T12:00:00Z');
    const after = new Date('2027-02-01T00:00:00Z');
    expect(pauseResult(lost, between)[0]).toMatchObject({ ahead: true });
    expect(pauseResult(lost, after)[0]).toMatchObject({ ahead: false });
  });

  it('says apart what there are no hours for', () => {
    const [first, second] = pause.rebooked_times;
    const lines = pauseResult({
      ...pause,
      rebooked_times: [],
      unbooked_times: [first],
      unpaid_times: [second],
    });
    expect(lines.map((line) => line.key)).toEqual(['NOT_BACK', 'NO_HOURS']);
  });

  it('does not ask for new times when an older pause did give some back', () => {
    const older = {
      ...pause,
      status: 'ended' as const,
      hold_mode: 'released' as const,
      rebooked_times: [],
      rebooked_session_ids: [7],
    };
    expect(pauseResult(older)).toEqual([]);
  });

  it('is empty while the pause is coming or running', () => {
    expect(pauseResult({ ...pause, status: 'scheduled' })).toEqual([]);
    expect(pauseResult({ ...pause, status: 'active' })).toEqual([]);
  });
});
