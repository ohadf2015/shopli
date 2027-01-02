/**
 * Turning a buying guide's picks into listings.
 *
 * A guide names a pick ("70mai M310 Plus", "20,000 mAh power bank") and a
 * search keyword. The affiliate search returns results by order volume, and
 * for anything with an accessory market the best sellers are the accessories:
 * measured 2026-11-15, "Xiaomi Smart Band 10" returned 19 straps, chargers and
 * cases and not one band; "power bank 20000mAh 22.5W" put an empty 18650
 * battery shell (₪24) third. Under the old "best of the top three" rule either
 * one could become the card under a pick that recommends something else.
 *
 * `minPriceUsd` is the guard: a pick that sets it is resolved from a wider
 * result page with everything below the floor dropped first. The floor is
 * coarse on purpose (a $3 strap against a $40 watch), so the exchange rates
 * here are round numbers, not quotes.
 */
import { USD_TO_ILS_RATE } from './landed-cost';
import { passesQualityGate } from './quality';

export interface BlogPick {
  /** Stable id for the pick; also the caption when `label` has no entry. */
  name: string;
  /** Caption by language, e.g. { en: '20,000 mAh', he: '20,000 מיליאמפר' }. */
  label?: Record<string, string>;
  keyword: string;
  /** Bind the pick to one listing (comparisons); `keyword` is the fallback if it is gone. */
  productId?: string;
  /** Drop results cheaper than this (in USD) before choosing the listing. */
  minPriceUsd?: number;
  /** Drop results dearer than this, so a budget guide does not answer with the enthusiast model. */
  maxPriceUsd?: number;
  /**
   * Keep only results whose title contains one of these (case-insensitive).
   * For model picks: "70mai A810S" also returns the older A810, which is a
   * different camera. Model names stay in Latin script in translated titles.
   */
  titleIncludes?: string[];
  /** Drop results whose title contains any of these, e.g. ['boom arm'] for a mic model. */
  titleExcludes?: string[];
  /** false when titles can't tell this model from look-alikes, so no "cheaper seller" claim is made. */
  sellerCompare?: boolean;
  /** Minimum order count a live listing must have when the guide states a higher bar than the site floor. */
  minOrders?: number;
  /** Goes into a wall socket: a title that names only another region's plug is dropped. */
  plug?: boolean;
}

/** USD per one unit of each currency. Rough: only used for a price floor. */
const USD_PER_UNIT: Record<string, number> = {
  USD: 1,
  EUR: 1.16,
  GBP: 1.32,
  ILS: 1 / USD_TO_ILS_RATE,
};

export function priceInUsd(price: number, currency?: string): number | null {
  const rate = USD_PER_UNIT[(currency || '').trim().toUpperCase()];
  if (rate == null || !Number.isFinite(price)) return null;
  return price * rate;
}

/** Result page size to ask for: wider when a floor will thin the results. */
export function pickPageSize(pick: BlogPick): number {
  return pick.minPriceUsd || pick.titleIncludes?.length || pick.titleExcludes?.length ? 50 : 6;
}

/**
 * The results a pick may be resolved to, in the order the API returned them.
 * A result in a currency we cannot convert is kept: the floor exists to drop
 * accessories, and failing closed on an unknown currency would empty the pick.
 */
export function pickCandidates<T extends { price: number; currency?: string; title?: string }>(
  products: T[],
  minPriceUsd?: number,
  titleIncludes?: string[],
  titleExcludes?: string[],
  maxPriceUsd?: number
): T[] {
  let out = products;
  if (minPriceUsd) {
    out = out.filter((p) => {
      const usd = priceInUsd(p.price, p.currency);
      return usd == null || usd >= minPriceUsd;
    });
  }
  if (maxPriceUsd) {
    out = out.filter((p) => {
      const usd = priceInUsd(p.price, p.currency);
      return usd == null || usd <= maxPriceUsd;
    });
  }
  if (titleIncludes?.length) {
    const needles = titleIncludes.map((n) => n.toLowerCase());
    // No fallback: a pick with no matching title shows its search chip, which
    // is better than a card for a different model.
    out = out.filter((p) => needles.some((n) => (p.title || '').toLowerCase().includes(n)));
  }
  if (titleExcludes?.length) {
    const bad = titleExcludes.map((n) => n.toLowerCase());
    out = out.filter((p) => !bad.some((n) => (p.title || '').toLowerCase().includes(n)));
  }
  return out;
}

/**
 * The cheapest seller of a compared pick's model across one search: same
 * model filter as the pick, the site's quality floor, at least 10 sold, then
 * lowest item price.
 * Item price only; shipping is not in the search response.
 */
export function cheapestSeller<T extends { price: number; currency?: string; title?: string; rating?: number; volume?: number }>(
  products: T[],
  pick: BlogPick
): T | null {
  if (pick.sellerCompare === false || !pick.titleIncludes?.length) return null;
  const sellers = pickCandidates(products, pick.minPriceUsd, pick.titleIncludes, pick.titleExcludes).filter(
    // A listing with no sales is often a spare part that names the model.
    (p) => p.price > 0 && (p.volume ?? 0) >= 10 && passesQualityGate(p)
  );
  return sellers.reduce<T | null>((min, p) => (!min || p.price < min.price ? p : min), null);
}
