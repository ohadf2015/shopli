import { getProductsByIds, searchAliExpress, type SearchProduct } from './aliexpress';
import { duplicateQueries, imageHash, isSameItem, specsAgree, worthSwitching, MIN_PRICE_RATIO } from './duplicates';
import { getRecommendationCatalogue } from './feed-store';
import { listingKey } from './listing-id';
import { recordedTwins } from './same-item';

export interface Offer {
  id: string;
  title: string;
  price: number;
  shopName: string;
  /** Positive feedback, 0-100. */
  rating: number;
  volume: number;
  affiliateLink: string;
}

export interface CheapestResult {
  /** Other listings of the same item whose price we read. */
  matches: number;
  /** Set only when one of them is a better buy than the listing being viewed. */
  cheaper: Offer | null;
  /** The ones priced for this region, cheapest first. Missing in answers cached before it was added. */
  listings?: Offer[];
  price: number;
  /** Positive feedback of the viewed seller, 0-100. */
  rating: number;
  volume?: number;
}

const MAX_PRICED = 4;

const toOffer = (p: SearchProduct): Offer => ({ id: p.id, title: p.title, price: p.price, shopName: p.shopName || '', rating: p.rating, volume: p.volume, affiliateLink: p.affiliateLink });

export async function findCheapestListing(id: string, region: string): Promise<CheapestResult | null> {
  // Matching reads English titles (the US listing); prices are read in the visitor's region.
  const [english] = await getProductsByIds([id], 'us');
  if (!english?.imageUrl) return null;
  const [local] = region === 'us' ? [english] : await getProductsByIds([id], region);
  if (!local || !(local.price > 0)) return null;

  const [searched, rows] = await Promise.all([
    Promise.allSettled(duplicateQueries(english.title).map((q) => searchAliExpress(q, region, 20, 'EN'))),
    getRecommendationCatalogue(region, { capMs: 2000 }),
  ]);
  const pools = searched.flatMap((r) => (r.status === 'fulfilled' ? [r.value] : []));
  const recorded = recordedTwins(local, rows || []);
  // A search that failed is not a search that found nothing: don't answer, so nothing gets cached.
  if (!pools.length && !recorded.length) return null;
  const own = listingKey(id);
  const candidates = [...new Map(pools.flat().map((p) => [listingKey(p.id), p])).values()].filter((p) => listingKey(p.id) !== own);
  const hash = await imageHash(english.imageUrl);
  if (!hash && !recorded.length) return null;
  const source = hash && { id, title: english.title, price: local.price, hash };
  const seen = source
    ? await Promise.all(
        candidates.slice(0, 40).map(async (p) => {
          const h = await imageHash(p.imageUrl || '');
          return h && isSameItem(source, { id: p.id, title: p.title, price: p.price, hash: h }) ? p : null;
        })
      )
    : [];
  const same = [
    ...new Map([
      ...recorded.map((r) => [listingKey(r.product_id), { id: r.product_id, price: r.price }] as const),
      ...seen.flatMap((p) => (p ? [[listingKey(p.id), { id: p.id, price: p.price }] as const] : [])),
    ]).values(),
  ].sort((a, b) => a.price - b.price);
  const viewed = { price: local.price, rating: local.rating, volume: local.volume };
  if (!same.length) return { matches: 0, cheaper: null, listings: [], ...viewed };

  // Search prices differ from product-page prices outside the US, so compare by id only.
  const found = await getProductsByIds(same.slice(0, MAX_PRICED).map((p) => p.id), region);
  if (!found.length) return null;
  const priced = found
    .filter((p) => p.currency === local.currency && p.affiliateLink && p.price >= local.price * MIN_PRICE_RATIO && specsAgree(local.title, p.title))
    .sort((a, b) => a.price - b.price);
  const best = priced.find((p) => worthSwitching(local, p));
  return { matches: priced.length, cheaper: best ? toOffer(best) : null, listings: priced.map(toOffer), ...viewed };
}
