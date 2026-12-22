import type { Pick } from './picks';
import { PICK_WINDOW_DAYS } from './ranking';
import { passesFeaturedGate } from './quality';
import { DUTY_FREE_THRESHOLD_USD, USD_TO_ILS_RATE } from './landed-cost';

export const TIKTOK_PICKS_PER_DAY = 3;
export const TIKTOK_MIN_DROP_PCT = 10;
export const TIKTOK_MIN_PER_DAY = 5;

export interface TiktokPick {
  day: string;
  position: number;
  productId: string;
  title: string;
  price: number;
  usualPrice: number;
  dropPct: number;
  perDay: number;
  rating: number;
  imageUrl: string;
  videoUrl: string | null;
}

/**
 * Today's video products: real drops against their own 14-day median, selling, well rated,
 * under the duty-free line so the shown price is what reaches Israel. A Latin word in the
 * Hebrew title is a brand or character name, which on TikTok reads as a knockoff ad.
 */
export function selectTiktokPicks(pool: Pick[], recentlyShown: Set<string>, day: string, usdIls = USD_TO_ILS_RATE): TiktokPick[] {
  const dutyFreeIls = DUTY_FREE_THRESHOLD_USD * usdIls;
  return pool
    .filter((p) =>
      p.reason === 'price_drop' &&
      p.dropPct >= TIKTOK_MIN_DROP_PCT &&
      p.perDay >= TIKTOK_MIN_PER_DAY &&
      p.priceMedian != null &&
      p.price <= dutyFreeIls &&
      passesFeaturedGate(p) &&
      !/[A-Za-z]/.test(p.title) &&
      !recentlyShown.has(p.productId))
    .slice(0, TIKTOK_PICKS_PER_DAY)
    .map((p, i) => ({
      day,
      position: i + 1,
      productId: p.productId,
      title: p.title,
      price: p.price,
      usualPrice: Math.round(p.priceMedian! * 100) / 100,
      dropPct: p.dropPct,
      perDay: Math.round(p.perDay),
      rating: p.rating,
      imageUrl: p.imageUrl,
      videoUrl: p.videoUrl || null,
    }));
}

/** The window behind usualPrice, printed on the page. */
export const TIKTOK_WINDOW_DAYS = PICK_WINDOW_DAYS;
