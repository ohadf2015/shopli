/**
 * What buyers say about a set of listings, added up from the tags they chose
 * on AliExpress and from how they rated the fit. Pure, so it can be tested.
 *
 * AliExpress pools reviews of similar items from different sellers, so two
 * listings can return the very same tags. A tag is counted once per pool: the
 * same tag id with the same count is the same pool.
 */
import type { BuyerTag, FitSplit } from './reviews';

export interface VoiceTag {
  /** The tag as buyers wrote it in English, lower case. */
  key: string;
  count: number;
}

export interface BuyerVoice {
  praise: VoiceTag[];
  complaints: VoiceTag[];
  fit: FitSplit | null;
  /** Listings whose tags were read. */
  listings: number;
}

/** Tags about the seller, the parcel or nothing in particular say nothing about the product. */
const GENERIC = new Set([
  'fast delivery', 'fast shipping', 'quick delivery', 'excellent', 'satisfactory', 'highly recommended', 'recommended',
  'good seller', 'great seller', 'as described', 'matches description', 'very good', 'good', 'nice', 'great',
  'good packaging', 'well packaged', 'good service', 'beautiful', 'perfect',
]);

export const tagKey = (text: string) => text.toLowerCase().replace(/[.!]+$/, '').replace(/\s+/g, ' ').trim();

export function summarizeVoice(
  listings: Array<{ tags?: BuyerTag[] | null; fit?: FitSplit | null }>,
  {
    maxPraise = 5,
    maxComplaints = 3,
    names = null,
  }: {
    maxPraise?: number;
    maxComplaints?: number;
    /** For another language: English tag to its translation. Tags without one are left out, so a page never mixes languages. */
    names?: Record<string, string> | null;
  } = {}
): BuyerVoice {
  const seen = new Set<string>();
  const praise = new Map<string, number>();
  const complaints = new Map<string, number>();
  let read = 0;
  for (const l of listings) {
    if (!l.tags?.length) continue;
    read++;
    for (const t of l.tags) {
      const pool = `${t.id}:${t.count}`;
      const key = tagKey(t.text);
      if (seen.has(pool) || !key || GENERIC.has(key)) continue;
      seen.add(pool);
      const shown = names ? names[key] : key;
      if (!shown) continue;
      const into = t.positive ? praise : complaints;
      into.set(shown, (into.get(shown) || 0) + t.count);
    }
  }
  const top = (m: Map<string, number>, n: number) =>
    [...m.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, n).map(([key, count]) => ({ key, count }));
  return { praise: top(praise, maxPraise), complaints: top(complaints, maxComplaints), fit: mergeFit(listings.map((l) => l.fit)), listings: read };
}

/** Fit ratings of several listings, weighted by how many buyers rated each. Pools are counted once. */
export function mergeFit(fits: Array<FitSplit | null | undefined>): FitSplit | null {
  const seen = new Set<string>();
  let n = 0;
  let s = 0;
  let o = 0;
  let g = 0;
  for (const f of fits) {
    if (!f || !f.count) continue;
    const pool = `${f.count}:${f.small}:${f.ok}:${f.large}`;
    if (seen.has(pool)) continue;
    seen.add(pool);
    n += f.count;
    s += f.small * f.count;
    o += f.ok * f.count;
    g += f.large * f.count;
  }
  return n ? { small: Math.round(s / n), ok: Math.round(o / n), large: Math.round(g / n), count: n } : null;
}
