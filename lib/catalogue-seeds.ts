/**
 * Human hair wigs and bundles: what shoppers from AI assistants look at and
 * buy, and what the collection sweep barely holds. The daily job saves a page
 * for more of them in each region. Listings are chosen on buyer rating and
 * orders alone; what a listing pays Shopli is never read.
 */
import { dedupeListings, hasSalesRecord } from './desk-robots';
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
