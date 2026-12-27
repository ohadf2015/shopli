import { waitUntil } from '@vercel/functions';
import { capped } from './api-cache';
import { getBlogPostsForRegionLive } from './blog';
import { getAllCollections } from './collections';
import { comparisons, comparisonServes } from './comparisons';
import { dealTag } from './deal-tag';
import { ENDED_PRODUCTS } from './ended-products';
import { getRecommendationCatalogue } from './feed-store';
import { getHebrewTitles } from './hebrew-titles';
import { ownListingId } from './listing-number';
import { getPriceTotals } from './price-totals';
import { passesQualityGate } from './quality';
import { PRICE_FRESH_MS, type CatalogueRow } from './recommend';
import { getRegion } from './regions';
import type { PageHit, ProductHit, Suggestions } from './search-results';
import { buildIndex, searchIndex, type SearchDoc, type SearchIndex } from './search-text';
import { searchStoreOffers } from './store-search';
import { listTrendPages } from './trend-page-store';
import { db as trendDb } from './trend-store';
import { liveThemes, themePath, tt } from './trend-themes';

/**
 * What a search finds without asking AliExpress: the products we already record for a
 * region, and our own pages. Both are matched in memory. A region holds a few thousand
 * products, read once an hour per instance (getRecommendationCatalogue), so a keystroke
 * costs no database trip.
 */

/**
 * One row per listing. AliExpress gives a product two numbers with a price each, and we can hold both; the one the
 * region sells it under counts, unless only the other has a price recent enough to print.
 */
export function oneRowEach(rows: CatalogueRow[], region: string, now = Date.now()): CatalogueRow[] {
  const byListing = new Map<string, CatalogueRow>();
  const { currency } = getRegion(region);
  const worth = (r: CatalogueRow, own: string) => (priceIsFresh(r, currency, now) ? 2 : 0) + (r.product_id === own ? 1 : 0);
  for (const r of rows) {
    const own = ownListingId(r.product_id, region);
    const held = byListing.get(own);
    if (!held || worth(r, own) > worth(held, own)) byListing.set(own, r);
  }
  return [...byListing.values()];
}

const priceIsFresh = (r: CatalogueRow, currency: string, now: number) => r.price > 0 && r.currency === currency && now - Date.parse(r.updated_at) < PRICE_FRESH_MS;

export interface ProductDoc extends SearchDoc {
  hit: ProductHit;
}

/** Products worth suggesting, findable by their page title, AliExpress's own title and their English title. */
export function productDocs(
  rows: CatalogueRow[],
  currency: string,
  { hebrew = new Map(), english = new Map(), now = Date.now() }: { hebrew?: Map<string, string>; english?: Map<string, string>; now?: number } = {}
): ProductDoc[] {
  return rows
    .filter((r) => r.price > 0 && r.image_url && passesQualityGate(r) && !(r.product_id in ENDED_PRODUCTS))
    .map((r) => {
      const title = hebrew.get(r.product_id) || r.title;
      const also = [title === r.title ? '' : r.title, english.get(r.product_id) || ''].join(' , ');
      const fresh = priceIsFresh(r, currency, now);
      return {
        title,
        also,
        category: r.category_path.split('>')[0].trim() || undefined,
        rating: r.rating,
        volume: r.volume,
        hit: { id: r.product_id, title, price: fresh ? r.price : null, currency: r.currency, imageUrl: r.image_url, rating: r.rating, volume: r.volume, categoryPath: r.category_path },
      };
    });
}

const RETRY_MS = 60_000;
const PAGES_MS = 10 * 60_000;

const products = new Map<string, { rows: CatalogueRow[]; index: SearchIndex<ProductDoc>; until: number }>();
type PageIndex = { index: SearchIndex<SearchDoc & { hit: PageHit }>; whole: boolean };
const pages = new Map<string, PageIndex & { until: number }>();

async function productIndex(region: string, capMs: number): Promise<SearchIndex<ProductDoc> | null> {
  const rows = await getRecommendationCatalogue(region, { capMs });
  if (!rows?.length) {
    // The read goes on behind this answer, so the next keystroke finds it done.
    waitUntil(getRecommendationCatalogue(region, { capMs: 10_000 }));
    return null;
  }
  const held = products.get(region);
  if (held?.rows === rows && Date.now() < held.until) return held.index;
  const { currency, lang } = getRegion(region);
  const [hebrew, us] = await Promise.all([
    region === 'il' ? capped(getHebrewTitles(rows.map((r) => r.product_id)), new Map<string, string>(), capMs) : null,
    lang === 'en' ? null : getRecommendationCatalogue('us', { capMs }),
  ]);
  const english = new Map((us || []).map((r) => [r.product_id, r.title]));
  const index = buildIndex(productDocs(oneRowEach(rows, region), currency, { hebrew: hebrew || undefined, english }));
  const whole = (region !== 'il' || !!hebrew?.size) && (lang === 'en' || !!us);
  products.set(region, { rows, index, until: whole ? Infinity : Date.now() + RETRY_MS });
  return index;
}

/** Products matching a search, best first; null when our records could not be read in time. */
export async function searchProducts(region: string, q: string, { limit = 6, capMs = 700, loose = false } = {}): Promise<ProductHit[] | null> {
  const [index, totals] = await Promise.all([productIndex(region, capMs), getPriceTotals(region, { capMs: Math.min(capMs, 400) })]);
  if (!index) return null;
  const seen = new Set<string>();
  // The same item is often listed by several sellers under one title or one photo.
  const repeat = (h: ProductHit) => seen.has(h.title) || seen.has(h.imageUrl) || (seen.add(h.title).add(h.imageUrl), false);
  return searchIndex(index, q, { limit: limit * 6, loose })
    .map((m, i) => ({ hit: m.doc.hit, i, score: m.score - (m.doc.hit.price == null ? 4 : 0) }))
    .sort((a, b) => b.score - a.score || a.i - b.i)
    .map((m) => m.hit)
    .filter((h) => !repeat(h))
    .slice(0, limit)
    .map((h) => ({ ...h, deal: h.price == null ? null : dealTag(totals?.get(h.id), h.price, h.rating) }));
}

/** Our pages written in the region's language, with the keywords they are about. */
export function staticPages(region: string, posts: Array<{ slug: string; title: Record<string, string>; keywords: string[] }>): Array<SearchDoc & { hit: PageHit }> {
  const { lang } = getRegion(region);
  const doc = (kind: PageHit['kind'], title: string | undefined, href: string, also: string[] = []) =>
    title ? [{ title, also: also.join(' , '), hit: { kind, title, href } }] : [];
  return [
    ...getAllCollections().flatMap((c) => {
      const name = c.name || c.tag || {};
      return doc('collection', name[lang], `/${region}/collection/${c.slug}`, [name.en || '', ...(c.keywords || [])]);
    }),
    ...posts.flatMap((p) => doc('guide', p.title[lang], `/${region}/blog/${p.slug}`, p.keywords)),
    ...comparisons
      .filter((c) => comparisonServes(c, region))
      .flatMap((c) => doc('compare', (c.title as Record<string, string>)[lang], `/${region}/compare/${c.slug}`, c.keywords)),
  ];
}

async function pageIndex(region: string): Promise<PageIndex> {
  const held = pages.get(region);
  if (held && Date.now() < held.until) return held;
  const sql = trendDb();
  const [posts, live] = await Promise.all([
    getBlogPostsForRegionLive(region),
    sql ? capped<Awaited<ReturnType<typeof listTrendPages>> | null>(listTrendPages(sql, region, 'live'), null, 800) : null,
  ]);
  const trend = (live || []).map((t) => {
    const title = t.body.name.charAt(0).toLocaleUpperCase() + t.body.name.slice(1);
    return { title, also: t.topic, hit: { kind: 'trend' as const, title, href: `/${region}/trend/${t.slug}` } };
  });
  const themes = liveThemes(region).map((t) => ({
    title: tt(t.title, getRegion(region).lang),
    also: [tt(t.metaTitle, getRegion(region).lang), t.slug.replace(/-/g, ' '), ...t.slots.map((s) => s.keywords[0])].join(' , '),
    hit: { kind: 'trend' as const, title: tt(t.title, getRegion(region).lang), href: themePath(region, t.slug) },
  }));
  const index = buildIndex([...themes, ...trend, ...staticPages(region, posts)]);
  const read = { index, whole: !!live, until: Date.now() + (live ? PAGES_MS : RETRY_MS) };
  pages.set(region, read);
  return read;
}

/** Everything the search box shows for what has been typed so far. */
export async function suggest(region: string, q: string): Promise<Suggestions> {
  const { currency, lang } = getRegion(region);
  const [found, ours, stores] = await Promise.all([
    searchProducts(region, q, { loose: true }),
    capped(pageIndex(region), null, 900),
    searchStoreOffers(q, region, currency, lang),
  ]);
  return {
    products: found || [],
    pages: ours ? searchIndex(ours.index, q, { limit: 4 }).map((m) => m.doc.hit) : [],
    stores: stores || [],
    complete: !!found && !!ours?.whole && !!stores,
  };
}
