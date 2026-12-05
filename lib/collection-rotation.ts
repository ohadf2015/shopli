/**
 * Which collections, and which of their keywords, the daily product sweep
 * searches today.
 *
 * Searching only `keywords[0]` of every collection meant the same ~8 products
 * per collection were re-read every day and the catalogue never grew past them.
 * The sweep now walks a different keyword each day, and regions other than IL
 * (whose function budget cannot cover every collection) take a rotating slice.
 */

export interface RotatableCollection {
  slug: string;
  keywords?: string[];
}

/** Days since 1970-01-01 (UTC), the counter every rotation below advances by. */
export function dayNumber(date: Date): number {
  return Math.floor(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()) / 86400000);
}

/** One keyword of the collection for this day; the list is walked in order, one step a day. */
export function keywordForDay(keywords: string[], day: number): string {
  return keywords[((day % keywords.length) + keywords.length) % keywords.length];
}

/**
 * Collections to sweep today. `perRegion` of them rotate through the list for a
 * region that cannot sweep everything; `null` means all of them (IL). Regions
 * start at different offsets so one day's sweep does not read the same
 * collections everywhere.
 */
export function collectionsForSweep<T extends RotatableCollection>(
  all: T[],
  regionIndex: number,
  date: Date,
  perRegion: number | null
): Array<{ coll: T; keyword: string }> {
  const usable = all.filter((c) => c.keywords && c.keywords.length > 0);
  const day = dayNumber(date);
  let picked = usable;
  if (perRegion !== null && usable.length > perRegion) {
    const start = (((day * perRegion + regionIndex * 7) % usable.length) + usable.length) % usable.length;
    picked = Array.from({ length: perRegion }, (_, i) => usable[(start + i) % usable.length]);
  }
  return picked.map((coll) => ({ coll, keyword: keywordForDay(coll.keywords!, day) }));
}
