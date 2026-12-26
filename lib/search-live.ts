import { searchAliExpress, withProductPageOffers, type SearchProduct } from './aliexpress';
import { capped } from './api-cache';
import { offersChecked } from './cache';
import { dealTag, type DealTag } from './deal-tag';
import { railBuyHref } from './out-link';
import { getPriceTotals } from './price-totals';
import { ownListingId } from './listing-number';
import { filterQuality } from './quality';
import { getRegion } from './regions';
import { searchProducts } from './search-catalogue';
import type { LiveResults, ProductHit } from './search-results';
import { rankByQuery } from './search-rank';
import { bySales, shorterQuery } from './search-text';

/** Cards from our own records shown while AliExpress answers. */
export const RECORDED_LIMIT = 12;
/** Fewer when they match only most of the words: a full match from AliExpress should still land on the first screens. */
const NEAR_LIMIT = 4;
const TOTAL_LIMIT = 24;
const PRICE_CAP_MS = 3000;
/** A throttled search retries for far longer than anyone waits; past this the page says AliExpress did not answer. */
const SEARCH_CAP_MS = 8000;

export type SearchCard = Pick<SearchProduct, 'id' | 'title' | 'price' | 'currency' | 'imageUrl' | 'affiliateLink' | 'rating' | 'volume'> &
  Partial<SearchProduct> & { deal?: DealTag | null };

const toCard = (h: ProductHit, region: string): SearchCard => ({
  id: h.id,
  title: h.title,
  price: h.price ?? 0,
  currency: h.currency,
  imageUrl: h.imageUrl,
  affiliateLink: railBuyHref(h.id, region),
  rating: h.rating,
  volume: h.volume,
  categoryPath: h.categoryPath,
  deal: h.deal ?? null,
});

/** What we can show at once: recorded products with a price recent enough to print. */
export async function recordedCards(region: string, q: string, { loose = false, limit = RECORDED_LIMIT } = {}): Promise<SearchCard[]> {
  const hits = await searchProducts(region, q, { limit: limit * 2, capMs: 1200, loose });
  return (hits || []).filter((h) => h.price != null).slice(0, limit).map((h) => toCard(h, region));
}

/** What the search page opens with. `near` when no recorded product holds every word and these hold most of them, as the search box shows them. */
export async function openingCards(region: string, q: string): Promise<{ products: SearchCard[]; near: boolean }> {
  const products = await recordedCards(region, q);
  if (products.length) return { products, near: false };
  const close = await recordedCards(region, q, { loose: true, limit: NEAR_LIMIT });
  return { products: close, near: close.length > 0 };
}

/**
 * One card per product. Of a listing's two numbers the region's own stays, as in the search box. Of sellers with
 * the same title and photo the cheapest stays, except that a listing from our records is never swapped for
 * another seller's: a cheaper one gets a card of its own, so the price a suggestion showed is still there.
 */
export function withoutRepeats(cards: SearchCard[], region: string, recorded: Set<string> = new Set()): SearchCard[] {
  const kept: SearchCard[] = [];
  const listing = (p: SearchCard) => ownListingId(p.id, region);
  const look = (p: SearchCard) => `${p.title} ${p.imageUrl}`;
  for (const p of cards) {
    if (!(p.price > 0)) continue;
    const twin = kept.findIndex((k) => listing(k) === listing(p));
    if (twin >= 0) {
      if (p.id === listing(p)) kept[twin] = p;
      continue;
    }
    const same = kept.filter((k) => look(k) === look(p));
    if (same.some((k) => k.price <= p.price)) continue;
    const swap = same.find((k) => !recorded.has(listing(k)));
    if (swap) kept[kept.indexOf(swap)] = p;
    else kept.push(p);
  }
  return kept;
}

const askAliExpress = (region: string, q: string): Promise<SearchProduct[] | null> =>
  capped(searchAliExpress(q, region, 40, undefined, { throwOnFailure: true }), null, SEARCH_CAP_MS).then((found) => found && filterQuality<SearchProduct>(found));

/**
 * AliExpress's own answer for the search, with every price, ours included, checked against the product page's.
 * With `closest`, a search that nothing matches in full gets the nearest things instead: recorded products that
 * hold most of its words, and AliExpress's answer to the same search one word shorter (one more call, only then).
 */
export async function liveResults(region: string, q: string, { closest = false } = {}): Promise<LiveResults<SearchCard> & { checked: boolean }> {
  const [opening, exact] = await Promise.all([
    closest ? openingCards(region, q) : recordedCards(region, q).then((products) => ({ products, near: false })),
    askAliExpress(region, q),
  ]);
  const ours = opening.products;
  const matched = (!opening.near && ours.length > 0) || !!exact?.length;
  const shorter = closest && exact && !matched ? shorterQuery(q, getRegion(region).lang) : '';
  const live = shorter ? await askAliExpress(region, shorter) : exact;
  const have = new Set(ours.map((p) => p.id));
  const more = rankByQuery((live || []).sort(bySales), shorter || q).filter((p) => !have.has(p.id));
  const all = [...ours, ...more.slice(0, TOTAL_LIMIT - ours.length)];
  const [priced, totals] = await Promise.all([withProductPageOffers(all as SearchProduct[], region, PRICE_CAP_MS), getPriceTotals(region)]);
  const products = withoutRepeats(priced as SearchCard[], region, new Set(ours.map((p) => ownListingId(p.id, region)))).map((p) => ({ ...p, deal: dealTag(totals?.get(p.id), p.price, p.rating) }));
  const left = new Set(products.map((p) => p.id));
  return {
    ok: !!exact,
    near: !matched && products.length > 0,
    products,
    gone: ours.filter((p) => !left.has(p.id)).map((p) => p.id),
    checked: offersChecked(priced),
  };
}
