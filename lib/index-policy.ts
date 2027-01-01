import { passesQualityGate } from './quality';
import { MIN_READINGS } from './verdict';
import { DECK_PATH } from './deck-nav';
import { REGIONS } from './regions';

/**
 * Which product pages Google is invited to index, and which it is told to skip.
 *
 * The sitemap listed every product the sweeps had ever seen, in nine regions:
 * thousands of pages that differ only by a title and a price, many of them the
 * same item listed by two sellers. Google answered with "Crawled - currently
 * not indexed". One deterministic rule set, used by the sitemap and by the page
 * itself so the two cannot disagree:
 *
 *   Real data (a page earns a place in the sitemap)
 *     - a price above zero;
 *     - a buyer rating or an order count (AliExpress reported at least one);
 *     - it clears the same quality floor the ranked lists use (lib/quality.ts);
 *     - at least MIN_READINGS daily price readings of our own (lib/verdict.ts),
 *       which is what the page's price verdict is built from;
 *     - a recent sweep still sees it listed, so it is in stock and resolves.
 *
 *   Thin (the page says noindex)
 *     - no price, or neither a rating nor an order count, or below the quality
 *       floor. Price readings are NOT part of this test: a product a visitor or
 *       an AI assistant just found has none yet, and hiding it would hide the
 *       pages that bring the traffic. It stays reachable and becomes a sitemap
 *       entry once enough readings exist.
 *
 *   Near-duplicate (the page names its best sibling as canonical)
 *     - another listing in the same region with the same main photo, or the same
 *       title once case and punctuation are ignored. The sibling with the most
 *       orders, then the best rating, then the most readings, then the lowest
 *       id, is the canonical one; only that page is listed in the sitemap.
 */

/** A recent sweep must have seen the listing within this many days (the feed's own freshness window). */
export const LISTED_WITHIN_DAYS = 14;
/** Price readings are counted over the same window the page's verdict reads. */
export const READINGS_WINDOW_DAYS = 60;
/** Daily price readings a product needs before the sitemap lists it. */
export const SITEMAP_MIN_READINGS = MIN_READINGS;

export interface IndexRow {
  id: string;
  region: string;
  title: string;
  price: number;
  /** Positive-feedback percent, 0-100; 0 = not reported. */
  rating: number;
  /** Lifetime orders; 0 = not reported. */
  volume: number;
  imageUrl: string;
  /** Daily price readings we hold for it. */
  readings: number;
}

/** Case, punctuation and spacing do not make two titles different. */
export function normalizeTitle(title: string): string {
  return title.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
}

/** Product pages with no price, no rating and no orders, or under the quality floor, have nothing of their own to index. */
export function isThin(p: Pick<IndexRow, 'price' | 'rating' | 'volume'>): boolean {
  if (!(p.price > 0)) return true;
  if (!(p.rating > 0) && !(p.volume > 0)) return true;
  return !passesQualityGate({ rating: p.rating, volume: p.volume });
}

/** Best first: most orders, best rating, most readings, then the lowest id so ties never flip between renders. */
export function compareBest(a: IndexRow, b: IndexRow): number {
  return (
    b.volume - a.volume ||
    b.rating - a.rating ||
    b.readings - a.readings ||
    a.id.length - b.id.length ||
    (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)
  );
}

export interface Family {
  /** The product's own stored row, when a sweep has seen it. */
  self: IndexRow | null;
  /** Other listings of the same item: same region, same photo or same normalised title. */
  siblings: IndexRow[];
  /** Daily price readings per region that still lists this product, itself included. */
  regions?: RegionReadings[];
  /** How often people asked for this product, over all regions. */
  asked?: number;
}

export interface RegionReadings {
  region: string;
  /** Days we hold a price for, from the daily record and the hourly price sweeps. */
  readings: number;
}

export type IndexDecision =
  | { index: true; canonicalId: null }
  | { index: true; canonicalId: string }
  | { index: false; canonicalId: null; reason: 'thin' };

/**
 * What the page for `self` should tell search engines, given `family`: every
 * other listing in the same region that belongs to the same near-duplicate
 * family, where two listings are in one family when they share a main photo or
 * a normalised title, directly or through a chain (A shares a photo with B, B
 * shares a title with C: A, B and C are one family). A thin page is noindex; a
 * duplicate of a better page points at it; everything else is left alone.
 *
 * Because the whole family is known, every duplicate points at the same best
 * page, never at an intermediate one, so no canonical chain can form.
 */
export function decideIndexing(self: IndexRow, family: IndexRow[]): IndexDecision {
  if (isThin(self)) return { index: false, canonicalId: null, reason: 'thin' };
  // A canonical that is itself noindex would hide the whole family.
  const others = family.filter((s) => !(s.id === self.id && s.region === self.region) && !isThin(s));
  const best = [self, ...others].sort(compareBest)[0];
  return best.id === self.id ? { index: true, canonicalId: null } : { index: true, canonicalId: best.id };
}

/**
 * The sitemap's test for one product: real data, and the canonical page of its family (`siblings` as in
 * decideIndexing). `open`: Google may index it, which already asks for a longer price history.
 */
export function inSitemap(self: IndexRow, siblings: IndexRow[], open = false): boolean {
  const d = decideIndexing(self, siblings);
  return d.index && d.canonicalId === null && (open || self.readings >= SITEMAP_MIN_READINGS);
}

/** Identity of a row within a region, for grouping listings. */
const rowKey = (r: IndexRow) => `${r.region}\u0000${r.id}`;

/**
 * Groups the rows of all regions into near-duplicate families (connected
 * components): listings joined by a shared main photo or a shared normalised
 * title, directly or through other listings. Returns, per row key, the other
 * members of its family. Union-find, so the cost is near-linear in the number of rows.
 */
export function familyIndex<T extends IndexRow>(rows: T[]): Map<string, T[]> {
  const parent = new Map<string, string>();
  const find = (k: string): string => {
    let root = k;
    while (parent.get(root) !== root) root = parent.get(root)!;
    let cur = k;
    while (parent.get(cur) !== root) {
      const next = parent.get(cur)!;
      parent.set(cur, root);
      cur = next;
    }
    return root;
  };
  const union = (a: string, b: string) => {
    const ra = find(a);
    const rb = find(b);
    if (ra !== rb) parent.set(ra, rb);
  };
  for (const r of rows) parent.set(rowKey(r), rowKey(r));

  const firstBySignal = new Map<string, string>();
  const link = (signal: string, k: string) => {
    const seen = firstBySignal.get(signal);
    if (seen === undefined) firstBySignal.set(signal, k);
    else union(seen, k);
  };
  for (const r of rows) {
    const k = rowKey(r);
    if (r.imageUrl) link(`img|${r.region}|${r.imageUrl}`, k);
    const t = normalizeTitle(r.title);
    if (t) link(`title|${r.region}|${t}`, k);
  }

  const byRoot = new Map<string, T[]>();
  for (const r of rows) {
    const root = find(rowKey(r));
    (byRoot.get(root) || byRoot.set(root, []).get(root)!).push(r);
  }
  const out = new Map<string, T[]>();
  for (const r of rows) {
    const members = byRoot.get(find(rowKey(r)))!;
    out.set(rowKey(r), members.filter((m) => m !== r));
  }
  return out;
}

/**
 * Every product the sitemap should list, from one batch of rows (all regions):
 * real data, enough readings, and the single canonical page of its family.
 */
export function selectSitemapProducts<T extends IndexRow>(rows: T[], open: (r: T) => boolean = () => false): T[] {
  const families = familyIndex(rows);
  return rows.filter((r) => inSitemap(r, families.get(rowKey(r)) || [], open(r)));
}

/**
 * The decision for a product page. `page` is what the page is showing now; the
 * stored row can fill a rating or an order count the live answer left out.
 *
 * `family` null means the lookup failed: the page then keeps its defaults,
 * because a database outage must not noindex the catalogue. The four placeholder
 * listings in lib/demo-products.ts are always thin: their ratings are made up.
 */
export function pageIndexDecision(page: IndexRow, family: Family | null, placeholder = false): IndexDecision {
  if (placeholder) return { index: false, canonicalId: null, reason: 'thin' };
  if (!family) return { index: true, canonicalId: null };
  const self: IndexRow = {
    ...page,
    rating: Math.max(page.rating, family.self?.rating ?? 0),
    volume: Math.max(page.volume, family.self?.volume ?? 0),
  };
  return decideIndexing(self, family.siblings);
}

/**
 * Interactive pages that are tools, not landing pages: their content is a different shuffle for
 * every visitor, so they say noindex and stay out of the sitemap. The products they show are
 * indexed on their own pages, under the rules above.
 */
export const TOOL_PAGES: readonly string[] = [DECK_PATH];

export const toolPageIndexable = (slug: string): boolean => !TOOL_PAGES.includes(slug);

/** Regions that share a page language show one text with another price. */
const textLanguage = (region: string) => REGIONS[region]?.lang ?? 'en';
const GOOGLE_REGION_ORDER = ['eu', 'us', 'uk', 'de', 'fr', 'es', 'it', 'ru', 'il'];
/** A week of our own daily prices: history the seller's page does not show. */
export const GOOGLE_MIN_READINGS = 7;
/** Visits from assistants, price checks and buy clicks, over all regions. */
export const GOOGLE_MIN_ASKED = 3;
/** Lifetime orders that stand in for people asking: the products that earned Google clicks in 2026 and have recorded sales all had more than 11,000. */
export const GOOGLE_MIN_ORDERS = 10_000;
/** The day these rules last changed. The sitemap never dates a product page earlier, so Google comes back and reads the new tag. */
export const GOOGLE_RULES_SINCE = '2027-01-01';

/**
 * Pages Google is told to skip while Bing and the AI assistants keep them. Google judges the site
 * as a whole, and thousands of listings that mostly repeat the seller's text read as a copied shop.
 * Google gets a product once per page language, in a fixed region order so the choice never flips
 * from day to day, and only with a week of our own prices and either people who asked for it or
 * enough buyers that others search for it by name. An unread family or region list changes nothing.
 */
export function hideProductFromGoogle(region: string, regions: RegionReadings[] | undefined, asked: number | undefined, orders: number): boolean {
  if (!regions || asked === undefined) return false;
  if (asked < GOOGLE_MIN_ASKED && orders < GOOGLE_MIN_ORDERS) return true;
  const shown = regions
    .filter((r) => textLanguage(r.region) === textLanguage(region) && r.readings >= GOOGLE_MIN_READINGS)
    .sort((a, b) => GOOGLE_REGION_ORDER.indexOf(a.region) - GOOGLE_REGION_ORDER.indexOf(b.region))[0];
  return shown?.region !== region;
}

/** A collection is for Google only where its guide is written in the region's own language; the rest are product grids. */
export function hideCollectionFromGoogle(guide: { h1: Record<string, string> } | null, lang: string): boolean {
  return !guide?.h1[lang];
}
