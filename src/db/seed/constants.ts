/**
 * Shared constants for the Harbor & Vance CPAs demo fixture (M8).
 *
 * Every date in this seed is derived from NOW — never from `new Date()` /
 * `Date.now()` — so the fixture is reproducible and its "12 days overdue" /
 * "expires in 6 days" claims stay true no matter when the script runs.
 */

export const NOW = new Date("2026-08-13T12:00:00Z");

export const ORG_SLUG = "harbor-vance";
export const ORG_NAME = "Harbor & Vance CPAs";

/** Email domain for every person at the fixture firm (real + roster-only). */
export const FIRM_EMAIL_DOMAIN = "harborvance.example";

/** Marker prefix so the global KB library this script owns can be safely re-seeded. */
export const KB_SLUG_PREFIX = "core-";

export function daysFromNow(days: number): Date {
  return new Date(NOW.getTime() + days * 24 * 60 * 60 * 1000);
}

/**
 * A date `months` months before NOW, jittered by `dayOfMonthOffset` days so
 * events don't all land on the same day-of-month. Always <= NOW — this
 * helper means "in the past," and callers (including this file's own) have
 * gotten the jitter direction wrong before when `months` was 0, so the
 * clamp is load-bearing, not decorative.
 */
export function monthsBeforeNow(months: number, dayOfMonthOffset = 0): Date {
  const d = new Date(NOW);
  d.setUTCMonth(d.getUTCMonth() - months);
  d.setUTCDate(d.getUTCDate() + dayOfMonthOffset);
  return d.getTime() > NOW.getTime() ? new Date(NOW) : d;
}

/** Deterministic seeded PRNG (mulberry32) — reproducible across runs, no Math.random(). */
export function mulberry32(seed: number): () => number {
  let a = seed;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function pick<T>(rng: () => number, arr: readonly T[]): T {
  return arr[Math.floor(rng() * arr.length) % arr.length];
}

export function intBetween(rng: () => number, min: number, max: number): number {
  return min + Math.floor(rng() * (max - min + 1));
}
