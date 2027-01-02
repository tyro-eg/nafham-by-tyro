import { describe, expect, it } from 'vitest';
import type { FamilyChild, FamilySessionSummary } from '../../hooks/useFamily';
import type { TrialFollowUp } from '../../hooks/usePurchases';
import type { FamilyTrial } from '../../hooks/useTrial';
import { nameList, trialStage, type TrialFacts } from './trial-stage';

const now = new Date('2027-01-01T10:00:00Z');
const child = (over: Partial<FamilyChild> = {}) =>
  ({ id: 8, packages: [], latest_trial: null, ...over }) as FamilyChild;
const trial = (status: string, start: string): FamilySessionSummary => ({
  id: 1,
  slug: 's',
  status,
  start_time: start,
  end_time: new Date(new Date(start).getTime() + 1_800_000).toISOString(),
  course_name: 'IGCSE - G9 - Math',
  tutor_name: 'Zienab Habib',
});
const request = (status: string, created = '2026-12-31T10:00:00Z', id = 5) =>
  ({
    id,
    status,
    created_at: created,
    student: { id: 8, first_name: 'Salmaa', last_name: '' },
  }) as FamilyTrial;
const facts = (over: Partial<TrialFacts> = {}): TrialFacts => ({
  requests: [],
  followUps: [],
  allowance: [{ student_id: 8, first_name: 'S', used: 0, left: 3, max: 3 }],
  waitingFor: [],
  now,
  ...over,
});
const stage = (c: FamilyChild, f: TrialFacts) => trialStage(c, f)?.stage;

describe('trialStage', () => {
  it('offers the free trial to a child with no trial and no course', () => {
    expect(trialStage(child(), facts())).toEqual({
      stage: 'book',
      setback: undefined,
    });
  });

  it('is gone once the child has a course, or has paid for one', () => {
    const learning = child({
      packages: [{ id: 1 }] as FamilyChild['packages'],
    });
    expect(trialStage(learning, facts())).toBeNull();
    expect(trialStage(child(), facts({ waitingFor: [8] }))).toBeNull();
  });

  it('follows a request, then the confirmed trial, then the finished one', () => {
    for (const status of ['pending', 'awaiting_approval'])
      expect(stage(child(), facts({ requests: [request(status)] }))).toBe(
        'sent',
      );
    const coming = child({
      latest_trial: trial('scheduled', '2027-01-02T10:00:00Z'),
    });
    expect(stage(coming, facts({ requests: [request('booked')] }))).toBe(
      'booked',
    );
    const live = child({ latest_trial: trial('open', '2027-01-01T09:50:00Z') });
    expect(trialStage(live, facts())).toMatchObject({
      stage: 'booked',
      live: true,
    });
    const over = child({ latest_trial: trial('open', '2027-01-01T08:00:00Z') });
    expect(stage(over, facts())).toBe('checking');
    const followUps = [{ student_id: 8 }] as TrialFollowUp[];
    const held = child({
      latest_trial: trial('completed', '2026-12-30T10:00:00Z'),
    });
    expect(stage(held, facts({ followUps }))).toBe('done');
  });

  it("keeps another child's request out of it", () => {
    const other = {
      ...request('pending'),
      student: { id: 9, first_name: 'Ahmed', last_name: '' },
    } as FamilyTrial;
    expect(stage(child(), facts({ requests: [other] }))).toBe('book');
  });

  it('goes back to the offer after a no, saying why', () => {
    for (const status of ['unmatched', 'refused', 'cancelled'])
      expect(
        trialStage(child(), facts({ requests: [request(status)] })),
      ).toMatchObject({ stage: 'book', setback: { kind: status } });
    for (const status of ['cancelled', 'missed'])
      expect(
        trialStage(
          child({ latest_trial: trial(status, '2026-12-30T10:00:00Z') }),
          facts(),
        ),
      ).toMatchObject({ stage: 'book', setback: { kind: `trial_${status}` } });
    // An old cancelled request is not the story once a trial was held
    const held = child({
      latest_trial: trial('completed', '2026-12-30T10:00:00Z'),
    });
    const old = request('cancelled', '2026-12-01T10:00:00Z');
    expect(trialStage(held, facts({ requests: [old] }))).toEqual({
      stage: 'book',
      setback: undefined,
    });
  });

  it('offers nothing when the free trials are used up', () => {
    const allowance = [
      { student_id: 8, first_name: 'S', used: 3, left: 0, max: 3 },
    ];
    expect(trialStage(child(), facts({ allowance }))).toBeNull();
  });
});

describe('nameList', () => {
  it('joins names the way people say them', () => {
    expect(nameList(['Omar'], 'en')).toBe('Omar');
    expect(nameList(['Omar', 'Sara'], 'en')).toBe('Omar and Sara');
    expect(nameList(['Omar', 'Sara', 'Ali'], 'en')).toBe('Omar, Sara and Ali');
    expect(nameList(['عمر', 'سارة', 'علي'], 'ar')).toBe('عمر، سارة وعلي');
  });
});
