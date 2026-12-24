/** What is left, by the minute; a part of a minute counts as one */
export const countdown = (start: Date, now: Date) => {
  const minutes = Math.max(
    0,
    Math.ceil((start.getTime() - now.getTime()) / 60_000),
  );
  return {
    days: Math.floor(minutes / 1440),
    hours: Math.floor((minutes % 1440) / 60),
    minutes: minutes % 60,
  };
};
