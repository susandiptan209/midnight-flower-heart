// Time rules for the countdown. All values are absolute timestamps, so the
// visitor's own timezone never matters.

export const NEW_YEAR_AT = Date.parse("2027-01-01T00:00:00+05:30");

/** A page that wakes up long after midnight shows the greeting without fireworks. */
const LIVE_WINDOW_MS = 60_000;

export const isNewYear = (now: number) => now >= NEW_YEAR_AT;

const two = (n: number) => String(n).padStart(2, "0");

/** DD, HH, MM, SS left until the New Year; never negative. */
export function countdownParts(now: number): [string, string, string, string] {
  const left = Math.max(0, Math.ceil((NEW_YEAR_AT - now) / 1000));
  return [
    two(Math.floor(left / 86_400)),
    two(Math.floor(left / 3_600) % 24),
    two(Math.floor(left / 60) % 60),
    two(left % 60),
  ];
}

/** Fireworks belong only to the moment midnight passes while the page is open, once. */
export function shouldCelebrate(previous: number, now: number, celebrated: boolean): boolean {
  return (
    !celebrated && !isNewYear(previous) && isNewYear(now) && now - NEW_YEAR_AT < LIVE_WINDOW_MS
  );
}

export const formatVisits = (n: number) => `${String(n).padStart(3, "0")} VISITS`;

export type Visit = { visits: number | null; offset: number };

/**
 * A failed refresh keeps the last real count, and the first clock correction stays
 * so the countdown never jitters.
 */
export const mergeVisit = (old: Visit | undefined, fresh: Visit): Visit =>
  old ? { visits: fresh.visits ?? old.visits, offset: old.offset } : fresh;
