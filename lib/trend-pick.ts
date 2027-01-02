import { QUALITY_MIN_RATE, QUALITY_MIN_VOLUME } from './quality';
import type { ProductReviews } from './reviews';

/**
 * The one listing a trend page (and the popcorn pens page it grew out of)
 * recommends first: the best rated of the listings buyers do not complain
 * about, priced no higher than twice the median of what was found. With no
 * reviews read, the affiliate API's feedback percentage and orders decide.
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

/** Positive feedback pulled toward the quality floor while there are few orders. */
const feedbackScore = (p: { rating?: number; volume?: number }) =>
  ((p.rating ?? 0) * (p.volume ?? 0) + QUALITY_MIN_RATE * 200) / ((p.volume ?? 0) + 200);

/** Every listing good enough to be recommended, best rated first. */
export function pickable<T extends { price: number; reviews: Rated; rating?: number; volume?: number }>(found: T[]): T[] {
  if (!found.length) return [];
  const prices = found.map((p) => p.price).sort((a, b) => a - b);
  const cap = 2 * prices[Math.floor(prices.length / 2)];
  if (found.every((p) => !p.reviews)) {
    return found
      .filter((p) => p.price <= cap && (p.rating ?? 0) >= QUALITY_MIN_RATE && (p.volume ?? 0) >= QUALITY_MIN_VOLUME)
      .sort((a, b) => feedbackScore(b) - feedbackScore(a));
  }
  return found
    .filter(({ price, reviews: r }) => price <= cap && r && r.writtenCount >= MIN_WRITTEN && lowShare(r) <= MAX_LOW_SHARE)
    .sort((a, b) => pickScore(b.reviews!) - pickScore(a.reviews!));
}

export const pickTop = <T extends { price: number; reviews: Rated; rating?: number; volume?: number }>(found: T[]): T | null => pickable(found)[0] || null;
