import { getProductsByIds, searchAliExpress, type SearchProduct } from './aliexpress';
import { duplicateQueries, imageHash, isSameItem, worthSwitching } from './duplicates';

export interface CheapestResult {
  /** Other listings of the same item that we found and priced. */
  matches: number;
  /** Set only when one of them is cheaper than the listing being viewed. */
  cheaper: { id: string; title: string; price: number; shopName: string; rating: number; volume: number; affiliateLink: string } | null;
  price: number;
  /** Positive feedback of the viewed seller, 0-100. */
  rating: number;
}

export async function findCheapestListing(id: string, region: string): Promise<CheapestResult | null> {
  // Matching reads English titles (the US listing); prices are read in the visitor's region.
  const [english] = await getProductsByIds([id], 'us', { asOnPage: true });
  if (!english?.imageUrl) return null;
  const [local] = region === 'us' ? [english] : await getProductsByIds([id], region, { asOnPage: true });
  if (!local || !(local.price > 0)) return null;

  const searched = await Promise.allSettled(duplicateQueries(english.title).map((q) => searchAliExpress(q, region, 20, 'EN')));
  const pools = searched.flatMap((r) => (r.status === 'fulfilled' ? [r.value] : []));
  // A search that failed is not a search that found nothing: don't answer, so nothing gets cached.
  if (!pools.length) return null;
  const candidates = [...new Map(pools.flat().map((p) => [p.id, p])).values()].filter((p) => p.id !== id);
  const hash = await imageHash(english.imageUrl);
  if (!hash) return null;
  const source = { id, title: english.title, price: local.price, hash };
  const same = (
    await Promise.all(
      candidates.slice(0, 40).map(async (p) => {
        const h = await imageHash(p.imageUrl || '');
        return h && isSameItem(source, { id: p.id, title: p.title, price: p.price, hash: h }) ? p : null;
      })
    )
  ).filter((p): p is SearchProduct => p !== null);
  if (!same.length) return { matches: 0, cheaper: null, price: local.price, rating: local.rating };

  // Search prices differ from product-page prices outside the US, so compare by id only.
  const priced = await getProductsByIds(
    [...same].sort((a, b) => a.price - b.price).slice(0, 4).map((p) => p.id),
    region,
    { asOnPage: true }
  );
  const best = priced
    .filter((p) => p.currency === local.currency && p.affiliateLink && worthSwitching(local, p))
    .sort((a, b) => a.price - b.price)[0];
  const cheaper = best
    ? { id: best.id, title: best.title, price: best.price, shopName: best.shopName || '', rating: best.rating, volume: best.volume, affiliateLink: best.affiliateLink }
    : null;
  return { matches: same.length, cheaper, price: local.price, rating: local.rating };
}
