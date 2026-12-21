import { searchAliExpress, withProductPageOffers, type SearchProduct } from './aliexpress';
import { capped } from './api-cache';
import { offersChecked } from './cache';
import { trackedBuyLink } from './product-copy';
import { filterQuality } from './quality';
import type { Twins } from './listing-id';
import { groupSameItem } from './same-item';
import { searchProducts } from './search-catalogue';
import { categoryName, type LiveResults, type ProductHit } from './search-results';
import { rankByQuery } from './search-rank';
import { bySales } from './search-text';

/** Cards from our own records shown while AliExpress answers. */
export const RECORDED_LIMIT = 12;
const TOTAL_LIMIT = 24;
const PRICE_CAP_MS = 3000;
/** A throttled search retries for far longer than anyone waits; past this the page says AliExpress did not answer. */
const SEARCH_CAP_MS = 8000;

export type SearchCard = Pick<SearchProduct, 'id' | 'title' | 'price' | 'currency' | 'imageUrl' | 'affiliateLink' | 'rating' | 'volume'> &
  Partial<Omit<SearchProduct, 'originalTitle'>> & { originalTitle?: string; kind?: string; twins?: Twins | null };

const toCard = (h: ProductHit): SearchCard => ({
  id: h.id,
  title: h.title,
  price: h.price ?? 0,
  currency: h.currency,
  imageUrl: h.imageUrl,
  affiliateLink: trackedBuyLink(h.id),
  rating: h.rating,
  volume: h.volume,
  ...(h.originalTitle ? { originalTitle: h.originalTitle } : {}),
  kind: h.kind || '',
  twins: h.twins || null,
});

/** What we can show at once: recorded products with a price recent enough to print. */
export async function recordedCards(region: string, q: string, kinds: 'leave' | 'only' = 'leave'): Promise<SearchCard[]> {
  const hits = await searchProducts(region, q, { limit: RECORDED_LIMIT * 2, capMs: 1200, kinds });
  return (hits || []).filter((h) => h.price != null).slice(0, RECORDED_LIMIT).map(toCard);
}

/** AliExpress's own answer for the search, with every price, ours included, checked against the product page's. */
export async function liveResults(region: string, q: string): Promise<LiveResults<SearchCard> & { checked: boolean }> {
  const [ours, live] = await Promise.all([
    recordedCards(region, q),
    capped(searchAliExpress(q, region, 40, undefined, { throwOnFailure: true }), null, SEARCH_CAP_MS),
  ]);
  const have = new Set(ours.map((p) => p.id));
  const more = rankByQuery(filterQuality<SearchProduct>(live || []).sort(bySales), q).filter((p) => !have.has(p.id));
  const named = [...ours, ...more.slice(0, TOTAL_LIMIT - ours.length)];
  // Things only their category matches come after everything whose name does.
  const taken = new Set(named.map((p) => p.id));
  const ofKind = named.length < TOTAL_LIMIT ? (await recordedCards(region, q, 'only')).filter((p) => !taken.has(p.id)) : [];
  const all = [...named, ...ofKind.slice(0, TOTAL_LIMIT - named.length)].map((p) => ({ ...p, kind: (p as SearchCard).kind || categoryName(p.categoryPath) }));
  const checkedCards = (await withProductPageOffers(all as SearchProduct[], region, PRICE_CAP_MS)) as SearchCard[];
  const left = new Set(checkedCards.map((p) => p.id));
  return { ok: !!live, products: groupSameItem(checkedCards), gone: ours.filter((p) => !left.has(p.id)).map((p) => p.id), checked: offersChecked(checkedCards) };
}
