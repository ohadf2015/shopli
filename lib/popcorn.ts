import { searchAliExpress, getProductsByIds, withPromotionLinks, type SearchProduct } from './aliexpress';
import { fetchProductReviews, type ProductReviews } from './reviews';

const PUFF = /פופקורן|נפוח|תופח|מתנפח|מתרחב|popcorn|puffy/i;
const PEN = /עט|טוש|\bpens?\b|marker/i;
const NOT_A_PEN_SET = /גוף|body/i;

export const isPopcornPen = (title: string) => PUFF.test(title) && PEN.test(title) && !NOT_A_PEN_SET.test(title);

/** Written reviews a set needs before its stars count for anything. */
const MIN_WRITTEN = 10;

type Rated = { averageStars: number; ratingCount: number; writtenCount: number } | null;

/** Stars pulled toward 4.0 while there are few of them, so 5.0 from one buyer does not win. */
const score = (r: NonNullable<Rated>) => (r.averageStars * r.ratingCount + 4 * 20) / (r.ratingCount + 20);

/** The one set to link: best rated among the reviewed ones, otherwise the most ordered. */
export function pickSet<T extends { price: number; volume: number; reviews: Rated }>(found: T[]): T | null {
  const prices = found.map((p) => p.price).sort((a, b) => a - b);
  const cap = 2 * prices[Math.floor(prices.length / 2)];
  const fair = found.filter((p) => p.price <= cap).sort((a, b) => b.volume - a.volume);
  const reviewed = fair.filter((p) => p.reviews && p.reviews.writtenCount >= MIN_WRITTEN);
  return reviewed.sort((a, b) => score(b.reviews!) - score(a.reviews!))[0] || fair[0] || null;
}

export interface PopcornPick {
  set: SearchProduct;
  reviews: ProductReviews | null;
  checkedAt: string;
}

/** One live popcorn pen set with what its buyers said. */
export async function popcornPick(): Promise<PopcornPick | null> {
  const batches = await Promise.all(
    ['popcorn pen', 'puffy popcorn pens'].map((q) => searchAliExpress(q, 'il', 20).catch(() => [] as SearchProduct[]))
  );
  const found = new Map(batches.flat().filter((p) => isPopcornPen(p.title)).map((p) => [p.id, p]));
  const candidates = await Promise.all(
    [...found.values()]
      .sort((a, b) => b.volume - a.volume)
      .slice(0, 8)
      .map(async (p) => ({ ...p, reviews: await fetchProductReviews(p.id, 'il') }))
  );
  const best = pickSet(candidates);
  if (!best) return null;
  // The by-id lookup is the price the checkout shows.
  const [priced] = await getProductsByIds([best.id], 'il').catch(() => [] as SearchProduct[]);
  if (!priced) return null;
  const [set] = await withPromotionLinks([priced]);
  return { set, reviews: best.reviews, checkedAt: new Date().toISOString() };
}
