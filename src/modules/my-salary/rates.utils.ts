/** Who a raise reaches, as the Admin records it */
export type RaiseAppliesTo =
  | 'renewals_and_new_packages'
  | 'all_sessions_from_effective_date'
  | 'new_packages_only';

/** A line of GET /my_rates: courses that read the same, in EGP an hour */
export interface MyRate {
  key: number;
  subject: string;
  curriculum: string;
  /** "G4–G9" */
  grades: string;
  /** Now; null when only a group rate is set */
  rate: number | null;
  /** Before the last raise; null without one */
  old_rate: number | null;
  raised_on: string | null;
  applies_to: RaiseAppliesTo | null;
  group_rate: number | null;
  group_rate_per: 'hour' | 'student';
  /** Approved, for a date still to come */
  upcoming: {
    rate: number;
    from: string;
    applies_to: RaiseAppliesTo;
  } | null;
}

/** 200 to 250 is 25 */
export const raisePercent = (from: number, to: number): number =>
  Math.round(((to - from) / from) * 1000) / 10;
