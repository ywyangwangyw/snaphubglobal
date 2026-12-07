/** How many closest saved fares a non-admin account can see. */
export const USER_MATCH_LIMIT = 10;

/** How many of the closest still-bookable fares to show beside that list. */
export const LIVE_MATCH_LIMIT = 3;

/** A checkout token older than this is treated as stale. Amex had already rejected one at about 90 minutes. */
export const BOOKING_HOLD_MS = 60 * 60 * 1000;

export function fareFreshness(observedAt: string, now = Date.now()): "live" | "stale" {
  const seen = Date.parse(observedAt);
  if (Number.isNaN(seen)) return "stale";
  return now - seen < BOOKING_HOLD_MS ? "live" : "stale";
}

export function faresForRole<T>(matches: readonly T[], role: "admin" | "user"): T[] {
  if (role === "admin") return [...matches];
  return matches.slice(0, USER_MATCH_LIMIT);
}

/** The saved checkout link, including the booking token from the last collection. */
export function reviewHref(reviewUrl: string): string {
  return reviewUrl;
}
