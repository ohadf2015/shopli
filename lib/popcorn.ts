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

/** One live popcorn pen set with what its buyers said. */
export async function popcornPick(region: string): Promise<PopcornPick | null> {
  // Translated titles word "popcorn" too many ways to filter on, so match on English ones.
  const language = region === 'il' ? undefined : 'EN';
  const batches = await Promise.all(
    ['popcorn pen', 'puffy popcorn pens'].map((q) => searchAliExpress(q, region, 20, language).catch(() => [] as SearchProduct[]))
  );
  const found = new Map(batches.flat().filter((p) => isPopcornPen(p.title)).map((p) => [p.id, p]));
  const candidates = await Promise.all(
    [...found.values()]
      .sort((a, b) => b.volume - a.volume)
      // Outside Israel the well reviewed sets sit lower in the order ranking.
      .slice(0, region === 'il' ? 8 : 12)
      .map(async (p) => ({ ...p, reviews: await fetchProductReviews(p.id, region) }))
  );
  const best = pickSet(candidates);
  if (!best) return null;
  // The by-id lookup is the price the checkout shows.
  const [priced] = await getProductsByIds([best.id], region).catch(() => [] as SearchProduct[]);
  if (!priced) return null;
  const [set] = await withPromotionLinks([priced]);
  return { set, reviews: best.reviews, checkedAt: new Date().toISOString() };
}
