import { getProductsByIds, otherListingId } from './aliexpress';
import { capped } from './api-cache';
import { getBlogPostLive } from './blog';
import { getFeaturedCollections } from './collections';
import { comparisonServes, getComparison } from './comparisons';
import { getFeedProduct } from './feed-store';
import { popcornPath } from './popcorn-path';
import { getHebrewTitles } from './hebrew-titles';
import { relatedCollections } from './pdp';
import { getProductCopy, storedListings } from './product-copy';
import { ALL_REGIONS, getRegion } from './regions';
import { regionHref } from './region-switch';
import { collectionsForBlog, collectionsForComparison } from './related-content';
import { liveResults, recordedCards } from './search-live';
import { headlineTitle } from './titles';
import { isTrendRegion } from './trend-page';
import { liveThemes, themeBySlug } from './trend-themes';
import { getTrendPage } from './trend-page-store';
import { isWeeklyRegion } from './weekly';
import { isWinterGearRegion } from './winter-gear';
import { isDeskRobotRegion } from './desk-robots';

/** A product as one of our regions lists it, in that region's language. */
export interface Listing {
  lang: string;
  title: string;
  category: string;
}

export interface MatchLookups {
  /** True or false when somebody could say, null when the check failed. */
  sold: (id: string, region: string) => Promise<boolean | null>;
  /** The listings we have stored, from any region. */
  listings: (id: string) => Promise<Listing[]>;
  /** The English listing as AliExpress gives it now, from a region other than `not`. */
  english: (id: string, not: string) => Promise<Listing | null>;
  /** Whether the search page for `q` would have anything on it. */
  finds: (q: string, region: string) => Promise<boolean>;
  hasGuide: (slug: string, region: string) => Promise<boolean>;
  hasTrend: (slug: string, region: string) => Promise<boolean>;
}

const langOf = (region: string) => getRegion(region)?.lang ?? 'en';

const LOOKUPS: MatchLookups = {
  sold: async (id, region) => {
    const [copy, row] = await Promise.all([getProductCopy(id, region), getFeedProduct(id, region)]);
    if (copy || (row && row.price > 0)) return true;
    return (await getProductsByIds([id], region, { throwOnFailure: true })).length > 0;
  },
  listings: async (id) => {
    const ids = [id, otherListingId(id)].filter((n): n is string => !!n);
    const [stored, hebrew] = await Promise.all([capped(storedListings(ids), [], 800), capped(getHebrewTitles(ids), new Map<string, string>(), 800)]);
    return [...[...hebrew.values()].map((title) => ({ lang: 'he', title, category: '' })), ...stored.map(({ region, ...l }) => ({ ...l, lang: langOf(region) }))];
  },
  english: async (id, not) => {
    const region = ALL_REGIONS.find((r) => r.lang === 'en' && r.code !== not)!.code;
    const [p] = await getProductsByIds([id], region);
    return p ? { lang: 'en', title: p.originalTitle || p.title, category: p.categoryPath } : null;
  },
  finds: async (q, region) =>
    (await recordedCards(region, q)).length > 0 || (await liveResults(region, q)).products.length > 0,
  hasGuide: async (slug, region) => !!(await getBlogPostLive(slug, region)),
  hasTrend: async (slug, region) => (await getTrendPage(slug, region))?.status === 'live',
};

/** Related collections whose own name the product shares: one keyword in common sends a dog's ball to the home gym, and so does a wide category like "Home & Garden" to the garden. */
function closestCollections(p: Listing): string[] {
  const words = new Set(`${p.title} ${p.category.split('>').pop()}`.toLowerCase().split(/[^a-z0-9]+/));
  return relatedCollections({ title: p.title, category: '', categoryPath: p.category }, Infinity)
    .map((c) => c.slug)
    .filter((slug) => slug.split('-').some((w) => w !== 'home' && words.has(w)));
}

/** The longest anyone waits for the next page to start loading. */
const SWITCH_LIMIT_MS = 2500;

/** The page in region `to` that matches `path`: the same one when that region has it, else the closest. */
export async function matchInRegion(path: string, to: string, look: MatchLookups = LOOKUPS, limitMs = SWITCH_LIMIT_MS): Promise<string> {
  const end = Date.now() + limitMs;
  /** The lookup's answer, or `unknown` once it fails or the time for the whole switch is up. */
  const ask = <T>(work: Promise<T>, unknown: T) => capped(work, unknown, Math.max(0, end - Date.now()));
  const home = `/${to}`;
  const popcorn = /^(?:\/[a-z]{2})?\/popcorn-pens(\/ideas)?$/.exec(path);
  if (popcorn) return popcornPath(to, popcorn[1] ? '/ideas' : '');
  const [, from, kind, slug] = /^\/([a-z]{2})\/([a-z-]+)(?:\/([\w-]+))?$/.exec(path) ?? [];
  if (!from) return home;
  const same = slug ? `${home}/${kind}/${slug}` : `${home}/${kind}`;
  const collection = (slugs: string[], otherwise: string) => {
    const live = new Set(getFeaturedCollections(to, Infinity).map((c) => c.slug));
    const hit = slugs.find((s) => live.has(s));
    return hit ? `${home}/collection/${hit}` : otherwise;
  };

  switch (kind) {
    case 'product': {
      if (!slug || !/^\d{10,20}$/.test(slug)) return home;
      // An unanswered check is not a no: the product page asks again itself.
      const stored = ask(look.listings(slug), []);
      if ((await ask(look.sold(slug, to), null)) !== false) return same;
      const listings = [...(await stored)];
      let english = listings.find((l) => l.lang === 'en');
      if (!english) {
        english = (await ask(look.english(slug, to), null)) ?? undefined;
        if (english) listings.push(english);
      }
      // AliExpress answers a title in another language with nothing, or with unrelated products.
      const title = listings.find((l) => l.lang === langOf(to))?.title;
      const q = title && headlineTitle(title);
      if (q && (await ask(look.finds(q, to), false))) return `${home}/search?q=${encodeURIComponent(q)}`;
      // Collections are matched on English words.
      return english ? collection(closestCollections(english), home) : home;
    }
    case 'blog':
      return slug && (await ask(look.hasGuide(slug, to), false)) ? same : collection(collectionsForBlog(slug ?? ''), `${home}/blog`);
    case 'compare': {
      const c = slug ? getComparison(slug) : undefined;
      return c && comparisonServes(c, to) ? same : collection(collectionsForComparison(slug ?? ''), `${home}/compare`);
    }
    case 'trend':
      if (slug && themeBySlug(slug)) return liveThemes(to).some((t) => t.slug === slug) ? same : `${home}/trend`;
      return slug && isTrendRegion(to) && (await ask(look.hasTrend(slug, to), false)) ? same : `${home}/trend`;
    case 'early':
      return isTrendRegion(to) ? same : `${home}/trend`;
    case 'winter':
      return isWinterGearRegion(to) ? same : `${home}/winter`;
    case 'ai-desk-robots':
      return isDeskRobotRegion(to) ? same : `${home}/search?q=${encodeURIComponent('ai desk robot')}`;
    case 'weekly':
      return isWeeklyRegion(to) ? same : `${home}/trending`;
    case 'aliexpress-deals':
      return to === 'il' ? same : isWeeklyRegion(to) ? `${home}/weekly` : `${home}/trending`;
    default: {
      const href = regionHref(path, to);
      return href.startsWith('/api/') ? home : href;
    }
  }
}
