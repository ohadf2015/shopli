import { searchAliExpress, withProductPageOffers, type SearchProduct } from './aliexpress';
import { capped } from './api-cache';
import { offersChecked } from './cache';
import { railBuyHref } from './out-link';
import { filterQuality } from './quality';
import { searchProducts } from './search-catalogue';
import type { LiveResults, ProductHit } from './search-results';
import { rankByQuery } from './search-rank';
import { bySales } from './search-text';

/** Cards from our own records shown while AliExpress answers. */
export const RECORDED_LIMIT = 12;
const TOTAL_LIMIT = 24;
const PRICE_CAP_MS = 3000;
/** A throttled search retries for far longer than anyone waits; past this the page says AliExpress did not answer. */
const SEARCH_CAP_MS = 8000;

export type SearchCard = Pick<SearchProduct, 'id' | 'title' | 'price' | 'currency' | 'imageUrl' | 'affiliateLink' | 'rating' | 'volume'> & Partial<SearchProduct>;

const toCard = (h: ProductHit, region: string): SearchCard => ({
  id: h.id,
  title: h.title,
  price: h.price ?? 0,
  currency: h.currency,
  imageUrl: h.imageUrl,
  affiliateLink: railBuyHref(h.id, region),
  rating: h.rating,
  volume: h.volume,
});

/** What we can show at once: recorded products with a price recent enough to print. */
export async function recordedCards(region: string, q: string): Promise<SearchCard[]> {
  const hits = await searchProducts(region, q, { limit: RECORDED_LIMIT * 2, capMs: 1200 });
  return (hits || []).filter((h) => h.price != null).slice(0, RECORDED_LIMIT).map((h) => toCard(h, region));
}

/** AliExpress's own answer for the search, with every price, ours included, checked against the product page's. */
export async function liveResults(region: string, q: string): Promise<LiveResults<SearchCard> & { checked: boolean }> {
  const [ours, live] = await Promise.all([
    recordedCards(region, q),
    capped(searchAliExpress(q, region, 40, undefined, { throwOnFailure: true }), null, SEARCH_CAP_MS),
  ]);
  const have = new Set(ours.map((p) => p.id));
  const more = rankByQuery(filterQuality<SearchProduct>(live || []).sort(bySales), q).filter((p) => !have.has(p.id));
  const all = [...ours, ...more.slice(0, TOTAL_LIMIT - ours.length)];
  const products = (await withProductPageOffers(all as SearchProduct[], region, PRICE_CAP_MS)) as SearchCard[];
  const left = new Set(products.map((p) => p.id));
  return { ok: !!live, products, gone: ours.filter((p) => !left.has(p.id)).map((p) => p.id), checked: offersChecked(products) };
}
