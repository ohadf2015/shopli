import type { ProductReviews } from './reviews';

/**
 * The one listing a trend page (and the popcorn pens page it grew out of)
 * recommends first: the best rated of the listings buyers do not complain
 * about, priced no higher than twice the median of what was found.
 */

/** Written reviews a listing needs before its stars count for anything. */
export const MIN_WRITTEN = 10;
/** A listing above this share of 1 and 2 star ratings is not recommended. */
export const MAX_LOW_SHARE = 0.1;

export type Rated = Pick<ProductReviews, 'averageStars' | 'ratingCount' | 'writtenCount' | 'histogram'> | null;

/** Stars pulled toward 4.0 while there are few of them. */
export const pickScore = (r: NonNullable<Rated>) => (r.averageStars * r.ratingCount + 4 * 20) / (r.ratingCount + 20);

/** Share of ratings at one or two stars. */
export const lowShare = (r: NonNullable<Rated>) => (r.ratingCount ? (r.histogram[1] + r.histogram[2]) / r.ratingCount : 1);

export function pickTop<T extends { price: number; reviews: Rated }>(found: T[]): T | null {
  if (!found.length) return null;
  const prices = found.map((p) => p.price).sort((a, b) => a - b);
  const cap = 2 * prices[Math.floor(prices.length / 2)];
  const good = found.filter(
    ({ price, reviews: r }) => price <= cap && r && r.writtenCount >= MIN_WRITTEN && lowShare(r) <= MAX_LOW_SHARE
  );
  return good.sort((a, b) => pickScore(b.reviews!) - pickScore(a.reviews!))[0] || null;
}
