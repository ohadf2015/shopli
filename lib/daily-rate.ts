/** One product's lifetime order count on one day (YYYY-MM-DD). */
export interface DayVolume {
  day: string;
  volume: number;
}

const DAY_MS = 86400000;

/**
 * Units sold per day as the median of the one-day changes, or null under 3 changes.
 * Until 2026-12-08 a day's reading came from one of two APIs that report different
 * totals, so first-to-last turned one switched reading into thousands a day.
 * AliExpress's count also falls on its own: a listing that mostly falls reads as 0, never
 * as a negative. Falls stay in the median, because leaving them out and keeping the rebounds
 * would print hundreds a day for a listing whose count went down.
 */
export function medianDailyRate(readings: DayVolume[]): number | null {
  const sorted = [...readings].sort((a, b) => a.day.localeCompare(b.day));
  const steps: number[] = [];
  for (let i = 1; i < sorted.length; i++) {
    const days = Math.round((Date.parse(sorted[i].day) - Date.parse(sorted[i - 1].day)) / DAY_MS);
    if (days > 0) steps.push((sorted[i].volume - sorted[i - 1].volume) / days);
  }
  if (steps.length < 3) return null;
  steps.sort((a, b) => a - b);
  const mid = steps.length >> 1;
  return Math.max(0, steps.length % 2 ? steps[mid] : (steps[mid - 1] + steps[mid]) / 2);
}

/** How many of the newest one-day changes the recent rate is the median of; page copy prints it. */
export const RECENT_CHANGES = 3;

/** The usual rate over all readings and the rate over the last RECENT_CHANGES, both by medianDailyRate. */
export function recentAndUsualRate(readings: DayVolume[]): { usual: number; recent: number } | null {
  const sorted = [...readings].sort((a, b) => a.day.localeCompare(b.day));
  const usual = medianDailyRate(sorted);
  const recent = medianDailyRate(sorted.slice(-(RECENT_CHANGES + 1)));
  return usual == null || recent == null ? null : { usual, recent };
}
