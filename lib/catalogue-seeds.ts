/**
 * Human hair wigs and bundles: what shoppers from AI assistants look at and
 * buy, and what the collection sweep barely holds. The daily job saves a page
 * for more of them in each region. Listings are chosen on buyer rating and
 * orders alone; what a listing pays Shopli is never read.
 */
import { dedupeListings, hasSalesRecord } from './desk-robots';
import { titleTokenOverlap, tokenizeTitle } from './similar';
import type { RegionCode } from './regions';

export const SEED_REGIONS: RegionCode[] = ['us', 'uk', 'eu', 'fr', 'de', 'es', 'it'];

/** Searches, in English, whose results are then matched on the English title. */
export const HAIR_QUERIES = [
  'human hair wig',
  '13x4 lace front human hair wig',
  '13x6 lace front human hair wig',
  'glueless human hair wig',
  'bob human hair wig',
  'curly human hair wig',
  'human hair wig with bangs',
  'human hair bundles with closure',
  'human hair extensions',
];

/** New listings per region and day, so a region fills up over a week and every page gets its price history from day one. */
export const SEEDS_PER_REGION = 20;

const HUMAN_HAIR = /\bhuman[- ]hair\b|\bremy hair\b/i;
const HAIR_PIECE = /\bwigs?\b|\bbundles?\b|\bclosures?\b|\bfrontals?\b|\bextensions?\b|\bweaves?\b|\bponytail\b|\btoupee\b/i;
/** Tools and supplies, dolls, and hair that is not, or only partly, human. */
const NOT_HAIR = /synthetic|\bblend|\bmix(ed)? (hair|fib)|heat[- ]resistant|fib(er|re)|\byak\b|\bdoll|\bbjd\b|mannequin|training head|\b(beads?|rings?|glue|adhesive|remover|tape roll|needles?|thread|pliers?|comb|brush|stand|holder|hanger|storage|bag|grip|dye)\b|wig caps?\b|\bfor (human )?hair extensions?\b/i;

export const isHumanHair = (title: string): boolean => HUMAN_HAIR.test(title) && HAIR_PIECE.test(title) && !NOT_HAIR.test(title);

/** The listings to add next: human hair, with a sales record, one copy of each, best selling first, not held yet. */
export function chooseSeeds<T extends { id: string; title: string; volume: number; rating: number }>(
  found: T[],
  held: ReadonlySet<string>,
  max = SEEDS_PER_REGION
): T[] {
  return dedupeListings(found.filter((p) => isHumanHair(p.title) && hasSalesRecord(p)))
    .filter((p) => !held.has(p.id))
    .slice(0, max);
}

/**
 * Neighbour seeds: more listings like the ones real visitors clicked through to
 * AliExpress. A page click is the step that earns, so the products that drew
 * clicks in a region say what its next pages should be. Israel is included:
 * a click there earned the most per click in December.
 */
export const NEIGHBOUR_REGIONS: RegionCode[] = [...SEED_REGIONS, 'il'];
/** Days of page clicks the job reads. */
export const NEIGHBOUR_WINDOW_DAYS = 14;
/** Most-clicked products per region that each get a search. */
export const NEIGHBOUR_SOURCES = 6;
/** New listings per clicked product and day. */
export const NEIGHBOURS_PER_SOURCE = 4;
/** How much of a clicked product's title a listing has to share to count as like it. */
export const NEIGHBOUR_MIN_OVERLAP = 0.2;
const QUERY_WORDS = 5;

/** A search for listings like a clicked product: the first words of its title that carry meaning. */
export function neighbourQuery(title: string): string | null {
  const words = tokenizeTitle(title).filter((w) => !/\d/.test(w)).slice(0, QUERY_WORDS);
  return words.length >= 2 ? words.join(' ') : null;
}

/** Listings like `source` to add next: same kind of product, a sales record, one copy each, best selling first, not held yet. */
export function chooseNeighbours<T extends { id: string; title: string; volume: number; rating: number }>(
  found: T[],
  source: { id: string; title: string },
  held: ReadonlySet<string>,
  max = NEIGHBOURS_PER_SOURCE
): T[] {
  return dedupeListings(
    found.filter((p) => p.id !== source.id && hasSalesRecord(p) && titleTokenOverlap(p.title, source.title) >= NEIGHBOUR_MIN_OVERLAP)
  )
    .filter((p) => !held.has(p.id))
    .slice(0, max);
}

export interface ClickedSource {
  region: string;
  id: string;
  title: string;
  clicks: number;
}

/** Each region's most-clicked product pages, most clicks first, for the regions the job seeds. */
export function topClickedSources(rows: ClickedSource[], perRegion = NEIGHBOUR_SOURCES): Map<string, ClickedSource[]> {
  const out = new Map<string, ClickedSource[]>();
  for (const r of [...rows].sort((a, b) => b.clicks - a.clicks)) {
    if (!(NEIGHBOUR_REGIONS as string[]).includes(r.region) || !r.title) continue;
    const list = out.get(r.region) ?? [];
    if (list.length < perRegion && !list.some((s) => s.id === r.id)) list.push(r);
    out.set(r.region, list);
  }
  return out;
}
