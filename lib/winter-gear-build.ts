/**
 * Live lookups behind the winter gear guides. Server only.
 *
 * Listings are found with English searches and matched on their English
 * titles, then priced, titled and linked for the page's region. Buyer tags and
 * fit ratings are read in English, where they are counted; quotes are read in
 * the page's language.
 */
import { getProductsByIds, searchAliExpress, withPromotionLinks, type SearchProduct } from './aliexpress';
import { fetchProductReviews, type ProductReviews } from './reviews';
import { reviewDigest } from './trend-page-build';
import type { TrendReview } from './trend-page';
import { pickTop } from './trend-pick';
import { summarizeVoice, type BuyerVoice } from './buyer-voice';
import { chooseWinterListings, KIND_RULES, matchesWinterKind, type WinterGearKind } from './winter-gear';
import { winterGearCopy } from './winter-gear-copy';
import { getRegion } from './regions';

export interface WinterListing {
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
}

export interface WinterKindData {
  kind: WinterGearKind;
  listings: WinterListing[];
  topPickId: string | null;
  voice: BuyerVoice;
  checkedAt: string;
}

/** Regional price and title, four ids per call (the API's limit). */
async function priceForRegion(ids: string[], region: string): Promise<Map<string, SearchProduct>> {
  const chunks: string[][] = [];
  for (let i = 0; i < ids.length; i += 4) chunks.push(ids.slice(i, i + 4));
  const found = await Promise.all(chunks.map((c) => getProductsByIds(c, region).catch(() => [] as SearchProduct[])));
  return new Map(found.flat().map((p) => [p.id, p]));
}

const read = (id: string, region: string) =>
  fetchProductReviews(id, region, { pageSize: 20, timeoutMs: 5000 }).catch(() => null as ProductReviews | null);

export async function winterGearKind(kind: WinterGearKind, region: string): Promise<WinterKindData> {
  const checkedAt = new Date().toISOString();
  const empty = { kind, listings: [], topPickId: null, voice: summarizeVoice([]), checkedAt };
  const batches = await Promise.all(
    KIND_RULES[kind].queries.map((q) => searchAliExpress(q, region, 30, 'EN').catch(() => [] as SearchProduct[]))
  );
  const chosen = chooseWinterListings(kind, batches.flat());
  if (!chosen.length) return empty;

  const english = getRegion(region).lang === 'en';
  const [local, inEnglish, inLanguage] = await Promise.all([
    priceForRegion(chosen.map((p) => p.id), region),
    Promise.all(chosen.map((p) => read(p.id, 'us'))),
    english ? Promise.resolve(null) : Promise.all(chosen.map((p) => read(p.id, region))),
  ]);

  const kept: Array<{ listing: WinterListing; en: ProductReviews | null }> = [];
  chosen.forEach((p, i) => {
    const l = local.get(p.id);
    if (!l || !(l.price > 0) || !l.imageUrl) return;
    // The regional title can differ from the search one; an English one must still be of this kind.
    if (!/[֐-׿]/.test(l.title) && !matchesWinterKind(kind, l.title)) return;
    const own = inLanguage ? inLanguage[i] : inEnglish[i];
    // Stars and counts are the same in every language. Quotes are only shown in the page's language.
    const fallback = own ? null : reviewDigest(inEnglish[i]);
    const digest = own ? reviewDigest(own) : fallback && { ...fallback, praise: null, complaint: null };
    kept.push({
      en: inEnglish[i],
      listing: {
        id: p.id,
        title: l.title,
        price: l.price,
        currency: l.currency,
        imageUrl: l.imageUrl,
        affiliateLink: l.affiliateLink,
        volume: Math.max(l.volume, p.volume),
        rating: l.rating || p.rating,
        reviews: digest,
      },
    });
  });
  if (!kept.length) return empty;

  const listings = await withPromotionLinks(kept.map((k) => k.listing));
  const top = pickTop(listings);
  return {
    kind,
    listings: top ? [top, ...listings.filter((l) => l.id !== top.id)] : listings,
    topPickId: top ? top.id : null,
    voice: summarizeVoice(kept.map((k) => k.en || {}), { names: winterGearCopy(getRegion(region).lang).tagNames }),
    checkedAt,
  };
}
