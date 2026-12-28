/** Days as yyyy-mm-dd, whole days on no particular clock */
const utc = (day: string) => Date.parse(`${day}T00:00:00Z`);

/** The days a pause covers, first and last included; 0 until both are given */
export const dayCount = (startsOn: string, endsOn: string) => {
  const days = Math.round((utc(endsOn) - utc(startsOn)) / 86_400_000) + 1;
  return Number.isNaN(days) ? 0 : days;
};

/** One week and two, when the limits allow them: the lengths most ask for */
export const quickWeeks = (minDays: number, maxDays: number) =>
  [1, 2].filter((weeks) => weeks * 7 >= minDays && weeks * 7 <= maxDays);
