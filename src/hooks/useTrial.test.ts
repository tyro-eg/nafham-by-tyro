import { describe, expect, it } from 'vitest';
import { isBeingBooked, isOpenTrial, type FamilyTrial } from './useTrial';

const trial = (over: object) => over as FamilyTrial;

describe('isOpenTrial', () => {
  it("keeps the family's own waiting requests and those our team is arranging", () => {
    expect(isOpenTrial(trial({ status: 'pending', actionable: true }))).toBe(
      true,
    );
    expect(isOpenTrial(trial({ status: 'unmatched', actionable: true }))).toBe(
      true,
    );
    expect(
      isOpenTrial(
        trial({ status: 'pending', actionable: false, from_team: true }),
      ),
    ).toBe(true);
  });

  it('leaves out the ones that are settled', () => {
    for (const status of ['booked', 'cancelled'])
      for (const from_team of [true, false])
        expect(
          isOpenTrial(trial({ status, actionable: false, from_team })),
        ).toBe(false);
  });
});

describe('isBeingBooked', () => {
  const said = (from_team: boolean, status: string, request_status: string) =>
    isBeingBooked({ from_team, status, request_status } as Parameters<
      typeof isBeingBooked
    >[0]);

  it("is our team's accepted trial with no lesson yet", () => {
    expect(said(true, 'accepted', 'pending')).toBe(true);
    expect(said(true, 'accepted', 'booked')).toBe(false);
    expect(said(true, 'pending', 'pending')).toBe(false);
    expect(said(false, 'accepted', 'pending')).toBe(false);
  });
});
