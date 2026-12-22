/**
 * How many days a renewal hold keeps the usual times, from its own dates:
 * 14 as a rule, more when a pause stretched it. Whole days, so a clock
 * change inside the window does not make it 13 or 15.
 */
export const renewalHoldDays = (hold: {
  starts_at: string;
  expires_at: string;
}): number =>
  Math.max(
    Math.round(
      (Date.parse(hold.expires_at) - Date.parse(hold.starts_at)) / 86_400_000,
    ),
    1,
  );
