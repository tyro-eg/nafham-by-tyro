/**
 * A waiting trial request past its answer-by time. The backend closes late
 * offers on its own schedule, so one can still come back as pending for a
 * while; it refuses to accept it ("The time to answer this request has
 * passed"), so the card keeps it with Decline only.
 */
export const isLateOffer = (
  offer: { status: string; expires_at?: string | null },
  now: Date,
): boolean => {
  if (offer.status !== 'pending' || !offer.expires_at) return false;
  const at = new Date(offer.expires_at).getTime();
  return Number.isFinite(at) && at <= now.getTime();
};
