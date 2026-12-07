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
  return steps.length % 2 ? steps[mid] : (steps[mid - 1] + steps[mid]) / 2;
}

/** The usual rate over all readings and the rate over the last 3 changes, both by medianDailyRate. */
export function recentAndUsualRate(readings: DayVolume[]): { usual: number; recent: number } | null {
  const sorted = [...readings].sort((a, b) => a.day.localeCompare(b.day));
  const usual = medianDailyRate(sorted);
  const recent = medianDailyRate(sorted.slice(-4));
  return usual == null || recent == null ? null : { usual, recent };
}
