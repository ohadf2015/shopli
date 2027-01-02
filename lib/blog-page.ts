import { createHash } from 'crypto';
import { getProductsByIds, searchAliExpress, withProductPageOffers } from './aliexpress';
import { readSnapshots, writeSnapshot } from './api-cache';
import { toPublicProduct } from './public-product';
import { getBlogPostLive, type BlogPost } from './blog';
import { cheapestSeller, pickCandidates, pickPageSize, type BlogPick } from './blog-picks';
import { offersChecked } from './cache';
import { namedAsTarget, plugFits } from './compare-sides';
import { filterQuality, QUALITY_MIN_RATE } from './quality';
import { getReviewCounts } from './review-store';

export interface GuideListings {
  pickProducts: any[];
  /** Cheapest seller of each compared pick's model, by pick name. */
  cheapest: Record<string, any>;
}

/** Same bar as a compared pick's cheapest seller (lib/blog-picks.ts). */
const MIN_PICK_ORDERS = 10;
const SNAPSHOT_PREFIX = 'blog:';
const snapshotKey = (region: string, slug: string) => `${SNAPSHOT_PREFIX}${region}:${slug}`;

/** The listing to show for a pick, or null: the guide then links to a search instead of showing a wrong or unproven product. */
export function bestForPick<T extends { price: number; currency?: string; title: string; rating: number; volume: number }>(products: T[], pick: BlogPick, region: string): T | null {
  const named = pickCandidates(products, pick.minPriceUsd, pick.titleIncludes, pick.titleExcludes, pick.maxPriceUsd).filter(
    (p) => (!pick.plug || plugFits(p.title, region)) && (!pick.titleIncludes?.length || !pick.titleIncludes.every((n) => !p.title.toLowerCase().includes(n.toLowerCase()) || namedAsTarget(p.title, n)))
  );
  // Results come in relevance order. Without a title filter only the first three are sure to be the thing searched for.
  const relevant = pick.titleIncludes?.length ? named : named.slice(0, 3);
  const minOrders = Math.max(MIN_PICK_ORDERS, pick.minOrders ?? 0);
  const proven = relevant.filter((p) => p.rating >= QUALITY_MIN_RATE && p.volume >= minOrders);
  return filterQuality(proven)[0] ?? null;
}

/** A guide's picks as live listings. `complete` is false when an answer was missing, so the page should be rebuilt soon. */
async function liveListings(post: BlogPost, region: string, lang: string): Promise<GuideListings & { complete: boolean }> {
  // Six at most: each is its own AliExpress search.
  const picks = (post.relatedProducts || []).slice(0, 6);
  const compared = new Set((post.comparison?.picks || []).map((c) => c.pick));

  const resolvePicks = async () => {
    // A comparison names exact listings; resolve those first, in one call.
    const boundIds = picks.map((pk) => pk.productId).filter(Boolean) as string[];
    const bound = boundIds.length ? await getProductsByIds(boundIds, region, { asOnPage: true }).catch(() => []) : [];
    const found = await Promise.all(
      picks.map(async (pick: BlogPick) => {
        const exact = pick.productId && bound.find((b) => b.id === pick.productId);
        if (exact) {
          const [priced] = await withProductPageOffers([exact], region);
          return { pick, best: priced };
        }
        // English in every region: the filters are English words, and translated titles are machine made.
        const products = await searchAliExpress(pick.keyword, region, pickPageSize(pick), post.regions ? undefined : 'EN').catch(() => []);
        const found = bestForPick(products, pick, region);
        if (!found) return null;
        const best = post.regions || lang === 'en' ? found : (await getProductsByIds([found.id], region, { asOnPage: true }).catch(() => []))[0] ?? found;
        const [priced] = await withProductPageOffers([best], region);
        return { pick, best: priced };
      })
    );
    const resolved = found.filter((r) => r?.best) as Array<{ pick: BlogPick; best: any }>;
    // Real rating counts for the products whose reviews we hold; cards show nothing for the rest.
    const counts = await getReviewCounts(region, resolved.map((r) => r.best.id)).catch(() => ({} as any));
    return { resolved, counts };
  };

  const findCheapest = () =>
    Promise.all(
      picks
        .filter((pk) => compared.has(pk.name))
        .map(async (pk) => {
          const low = cheapestSeller(await searchAliExpress(pk.keyword, region, 20).catch(() => []), pk);
          if (!low) return null;
          const [priced] = await withProductPageOffers([low], region, 3000);
          if (!priced) return null;
          return [pk.name, { id: priced.id, price: priced.price, shopName: priced.shopName || '', promoCode: priced.promoCode ?? null }] as const;
        })
    );

  const [{ resolved, counts }, cheapest] = await Promise.all([resolvePicks(), findCheapest()]);

  return {
    pickProducts: resolved.map(({ pick, best }) => ({
      id: best.id,
      title: best.title,
      price: best.price,
      originalPrice: best.originalPrice ?? null,
      imageUrl: best.imageUrl || '',
      affiliateLink: best.affiliateLink || '',
      rating: best.rating,
      reviewCount: counts[best.id]?.ratingCount ?? null,
      volume: best.volume,
      discount: best.discount ?? null,
      freeShipping: best.freeShipping ?? null,
      shopName: best.shopName ?? null,
      promoCode: best.promoCode ?? null,
      pickName: pick.label?.[lang] || pick.name,
      pickKey: pick.name,
    })),
    cheapest: Object.fromEntries(cheapest.filter(Boolean) as any),
    complete: (resolved.length > 0 || picks.length === 0) && offersChecked(resolved.map((r) => r.best)),
  };
}

export const isBuild = () => process.env.NEXT_PHASE === 'phase-production-build';

let buildSnapshots: Promise<Map<string, any>> | null = null;
const savedListings = () => (buildSnapshots ??= readSnapshots(SNAPSHOT_PREFIX));

/** Which picks a snapshot was made for; a guide whose picks or filters changed must not show the old listings. */
export const picksSignature = (post: BlogPost) =>
  createHash('sha1').update(JSON.stringify([post.relatedProducts, post.comparison?.picks.map((c) => c.pick)])).digest('hex');

type Saved = GuideListings & { picks?: string };

export function fitsPicks(saved: Saved | undefined, post: BlogPost): saved is Saved {
  return !!saved?.pickProducts?.length && saved.picks === picksSignature(post);
}

/** Guides a build can ship ready-made. One without fitting listings is rendered on its first visit instead. */
export async function guidesWithSnapshot(): Promise<Array<{ region: string; slug: string }>> {
  const out: Array<{ region: string; slug: string }> = [];
  for (const [key, saved] of await savedListings()) {
    const [, region, slug] = key.split(':');
    const post = await getBlogPostLive(slug, region);
    if (post && fitsPicks(saved, post)) out.push({ region, slug });
  }
  return out;
}

/** A saved guide as anyone may see it; older versions stored tracked links. */
export const publicListings = <T extends GuideListings>(saved: T, region: string): T => ({ ...saved, pickProducts: saved.pickProducts.map((p) => toPublicProduct(p, region)) });

/** Listings for a guide and how long the page built from them may stand, in seconds. */
export async function guideListings(post: BlogPost, region: string, lang: string): Promise<GuideListings & { revalidate: number }> {
  const key = snapshotKey(region, post.slug);
  if (isBuild()) {
    const saved = (await savedListings()).get(key);
    return fitsPicks(saved, post) ? { ...publicListings(saved, region), revalidate: 60 } : { pickProducts: [], cheapest: {}, revalidate: 1 };
  }
  const { complete, ...live } = await liveListings(post, region, lang);
  if (complete) {
    await writeSnapshot(key, { ...live, picks: picksSignature(post) });
    return { ...live, revalidate: 3600 };
  }
  const saved = (await readSnapshots(key)).get(key);
  return { ...(fitsPicks(saved, post) ? publicListings(saved, region) : live), revalidate: 60 };
}

const LANGS = new Set(['en', 'he', 'fr', 'de', 'es', 'it', 'ru']);

/** The post with only the page's language in it (English where that language is missing). */
export function inLanguage<T>(value: T, lang: string): T {
  if (Array.isArray(value)) return value.map((v) => inLanguage(v, lang)) as T;
  if (!value || typeof value !== 'object') return value;
  const entries = Object.entries(value);
  if (entries.length && entries.every(([k]) => LANGS.has(k))) {
    const own = (value as any)[lang];
    return (own ? { [lang]: own } : { en: (value as any).en ?? '' }) as T;
  }
  return Object.fromEntries(entries.filter(([, v]) => v !== undefined).map(([k, v]) => [k, inLanguage(v, lang)])) as T;
}
