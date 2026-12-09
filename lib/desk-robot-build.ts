/**
 * Live lookups behind the AI desk robot pages. Server only.
 *
 * Listings are found with English searches and matched on their English
 * titles, then priced, titled and linked for the page's region.
 */
import { getProductsByIds, searchAliExpress, withPromotionLinks, type SearchProduct } from './aliexpress';
import { fetchProductReviews, type ProductReviews } from './reviews';
import { reviewDigest } from './trend-page-build';
import type { TrendReview } from './trend-page';
import { pickTop } from './trend-pick';
import { chooseKindListings, DESK_ROBOT_KINDS, KIND_RULES, matchesKind, REPORTED_PRIVACY, type DeskRobotKind } from './desk-robots';

export interface DeskRobotListing {
  id: string;
  title: string;
  price: number;
  currency: string;
  imageUrl: string;
  /** The promotion link, rendered through /api/go. */
  affiliateLink: string;
  volume: number;
  rating: number;
  reviews: TrendReview | null;
  /** Named in a privacy report (matched on the English title). */
  reported: boolean;
}

export interface DeskRobotKindData {
  kind: DeskRobotKind;
  listings: DeskRobotListing[];
  topPickId: string | null;
  checkedAt: string;
}

/** Regional price and title, four ids per call (the API's limit). */
async function priceForRegion(ids: string[], region: string): Promise<Map<string, SearchProduct>> {
  const chunks: string[][] = [];
  for (let i = 0; i < ids.length; i += 4) chunks.push(ids.slice(i, i + 4));
  const found = await Promise.all(chunks.map((c) => getProductsByIds(c, region).catch(() => [] as SearchProduct[])));
  return new Map(found.flat().map((p) => [p.id, p]));
}

export async function deskRobotKind(kind: DeskRobotKind, region: string): Promise<DeskRobotKindData> {
  const checkedAt = new Date().toISOString();
  const batches = await Promise.all(
    KIND_RULES[kind].queries.map((q) => searchAliExpress(q, region, 30, 'EN').catch(() => [] as SearchProduct[]))
  );
  const chosen = chooseKindListings(kind, batches.flat());
  if (!chosen.length) return { kind, listings: [], topPickId: null, checkedAt };

  const [local, reviews] = await Promise.all([
    priceForRegion(chosen.map((p) => p.id), region),
    Promise.all(chosen.map((p) => fetchProductReviews(p.id, region, { pageSize: 20, timeoutMs: 5000 }).catch(() => null as ProductReviews | null))),
  ]);

  const priced = chosen
    .map((p, i) => {
      const l = local.get(p.id);
      if (!l || !(l.price > 0) || !l.imageUrl) return null;
      // The regional title can differ from the search one; an English one must still be of this kind.
      if (!/[\u0590-\u05FF]/.test(l.title) && !matchesKind(kind, l.title)) return null;
      return {
        id: p.id,
        title: l.title,
        price: l.price,
        currency: l.currency,
        imageUrl: l.imageUrl,
        affiliateLink: l.affiliateLink,
        volume: Math.max(l.volume, p.volume),
        rating: l.rating || p.rating,
        reviews: reviewDigest(reviews[i]),
        reported: REPORTED_PRIVACY.test(p.title),
      };
    })
    .filter((l): l is DeskRobotListing => !!l);
  const listings = await withPromotionLinks(priced);

  // A listing named in a privacy report stays listed, with its note, but is never the pick.
  const top = pickTop(listings.filter((l) => !l.reported));
  return {
    kind,
    listings: top ? [top, ...listings.filter((l) => l.id !== top.id)] : listings,
    topPickId: top ? top.id : null,
    checkedAt,
  };
}

export async function deskRobotHub(region: string): Promise<DeskRobotKindData[]> {
  return Promise.all(DESK_ROBOT_KINDS.map((k) => deskRobotKind(k, region)));
}
