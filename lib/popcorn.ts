import { searchAliExpress, getProductsByIds, withPromotionLinks, type SearchProduct } from './aliexpress';
import { fetchProductReviews, type ProductReviews } from './reviews';
import { pickTop } from './trend-pick';

// One popcorn set is listed only as a "3D paint marker".
const PUFF = /פופקורן|נפוח|תופח|מתנפח|מתרחב|טוש צבע תלת-ממדי|popcorn|puffy/i;
const PEN = /עט|טוש|\bpens?\b|marker/i;
// Sponge-canvas kits swell in water, not heat.
const NOT_A_PEN_SET = /גוף|body|sponge|ספוג/i;

export const isPopcornPen = (title: string) => PUFF.test(title) && PEN.test(title) && !NOT_A_PEN_SET.test(title);

/** The one set to link: the best rated of those buyers do not complain about, or none. Shared with the trend pages. */
export const pickSet = pickTop;

export interface PopcornPick {
  set: SearchProduct;
  reviews: ProductReviews | null;
  checkedAt: string;
}

// New listings outsell the reviewed ones, so search alone can miss every set with enough reviews.
const REVIEWED_SETS = ['1005013455391109', '1005013205496740', '1005013386506029'];

/** Search results plus the known sets it missed. A US listing number is the local one plus 2^51. */
export function withKnownSets<T extends { id: string }>(found: T[], known: T[]): T[] {
  const listing = (p: T) => Number(p.id) % 2 ** 51;
  const seen = new Set(found.map(listing));
  return [...found, ...known.filter((p) => !seen.has(listing(p)))];
}

/** One live popcorn pen set with what its buyers said. */
export async function popcornPick(region: string): Promise<PopcornPick | null> {
  // Translated titles word "popcorn" too many ways to filter on, so match on English ones.
  const language = region === 'il' ? undefined : 'EN';
  const [known, ...batches] = await Promise.all([
    getProductsByIds(REVIEWED_SETS, region).catch(() => [] as SearchProduct[]),
    ...['popcorn pen', 'puffy popcorn pens'].map((q) => searchAliExpress(q, region, 20, language).catch(() => [] as SearchProduct[])),
  ]);
  const found = new Map(batches.flat().filter((p) => isPopcornPen(p.title)).map((p) => [p.id, p]));
  const candidates = await Promise.all(
    withKnownSets([...found.values()], known).map(async (p) => ({ ...p, reviews: await fetchProductReviews(p.id, region) }))
  );
  const best = pickSet(candidates);
  if (!best) return null;
  // The by-id lookup is the price the checkout shows.
  const [priced] = await getProductsByIds([best.id], region).catch(() => [] as SearchProduct[]);
  if (!priced) return null;
  const [set] = await withPromotionLinks([priced]);
  return { set, reviews: best.reviews, checkedAt: new Date().toISOString() };
}
