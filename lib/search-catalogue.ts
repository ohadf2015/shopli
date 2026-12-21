import { waitUntil } from '@vercel/functions';
import { capped } from './api-cache';
import { getBlogPostsForRegionLive } from './blog';
import { getAllCollections } from './collections';
import { comparisons, comparisonServes } from './comparisons';
import { ENDED_PRODUCTS } from './ended-products';
import { getRecommendationCatalogue } from './feed-store';
import { getHebrewTitles } from './hebrew-titles';
import { listingKey } from './listing-id';
import { passesQualityGate } from './quality';
import { PRICE_FRESH_MS, type CatalogueRow } from './recommend';
import { getRegion } from './regions';
import { groupSameItem } from './same-item';
import { categoryName, type PageHit, type ProductHit, type Suggestions } from './search-results';
import { buildIndex, searchIndex, type SearchDoc, type SearchIndex } from './search-text';
import { searchStoreOffers } from './store-search';
import { listTrendPages } from './trend-page-store';
import { db as trendDb } from './trend-store';

/**
 * What a search finds without asking AliExpress: the products we already record for a
 * region, and our own pages. Both are matched in memory. A region holds a few thousand
 * products, read once an hour per instance (getRecommendationCatalogue), so a keystroke
 * costs no database trip.
 */

export interface ProductDoc extends SearchDoc {
  hit: ProductHit;
  /** Its most detailed title, to tell two versions of an item apart. */
  fullTitle: string;
}

/** What the US listing of an item adds to a page in another language. */
export interface EnglishName {
  title: string;
  path: string;
}

/** Products worth suggesting, findable by their page title, AliExpress's own title and their English title. */
export function productDocs(
  rows: CatalogueRow[],
  currency: string,
  { hebrew = new Map(), english = new Map(), inEnglish = false, now = Date.now() }: { hebrew?: Map<string, string>; english?: Map<string, EnglishName>; inEnglish?: boolean; now?: number } = {}
): ProductDoc[] {
  return rows
    .filter((r) => r.price > 0 && r.image_url && passesQualityGate(r) && !(r.product_id in ENDED_PRODUCTS))
    .map((r) => {
      const title = hebrew.get(r.product_id) || r.title;
      const us = english.get(listingKey(r.product_id));
      const also = [title === r.title ? '' : r.title, us?.title || ''].join(' , ');
      const type = r.product_type === 'AliExpress' ? '' : r.product_type;
      const kind = categoryName(r.category_path) || type;
      const fresh = r.currency === currency && now - Date.parse(r.updated_at) < PRICE_FRESH_MS;
      return {
        title,
        also,
        fullTitle: us?.title || r.title,
        kind: [r.category_path, type, us?.path || ''].join(' , '),
        category: (us?.path || (inEnglish ? r.category_path : '')).split('>')[0].trim() || undefined,
        rating: r.rating,
        volume: r.volume,
        hit: { id: r.product_id, title, ...(title === r.title ? {} : { originalTitle: r.title }), kind, price: fresh ? r.price : null, currency: r.currency, imageUrl: r.image_url, rating: r.rating, volume: r.volume },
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
  const english = new Map((us || []).map((r) => [listingKey(r.product_id), { title: r.title, path: r.category_path }]));
  const index = buildIndex(productDocs(rows, currency, { hebrew: hebrew || undefined, english, inEnglish: lang === 'en' }));
  const whole = (region !== 'il' || !!hebrew?.size) && (lang === 'en' || !!us);
  products.set(region, { rows, index, until: whole ? Infinity : Date.now() + RETRY_MS });
  return index;
}

/**
 * Products matching a search, one card per item, best first; null when our records could not be read
 * in time. `kinds` asks for those only the category speaks for ('only') or leaves them out ('leave').
 */
export async function searchProducts(region: string, q: string, { limit = 6, capMs = 700, loose = false, kinds = 'last' as 'last' | 'leave' | 'only' } = {}): Promise<ProductHit[] | null> {
  const index = await productIndex(region, capMs);
  if (!index) return null;
  const ranked = searchIndex(index, q, { limit: Infinity, loose })
    .filter((m) => kinds === 'last' || m.byKind === (kinds === 'only'))
    .slice(0, limit * 6)
    .map((m, i) => ({ doc: m.doc, byKind: m.byKind, i, score: m.score - (m.doc.hit.price == null ? 4 : 0) }))
    .sort((a, b) => Number(a.byKind) - Number(b.byKind) || b.score - a.score || a.i - b.i)
    .map(({ doc }) => ({ ...doc.hit, originalTitle: doc.fullTitle, shown: doc.hit.originalTitle }));
  return groupSameItem(ranked)
    .slice(0, limit)
    .map(({ shown, originalTitle, ...hit }) => (shown ? { ...hit, originalTitle: shown } : hit));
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
  const index = buildIndex([...trend, ...staticPages(region, posts)]);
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
