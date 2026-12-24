import { getProductsByIds } from './aliexpress';
import { capped } from './api-cache';
import { getBlogPostLive } from './blog';
import { comparisonServes, getComparison } from './comparisons';
import { getFeedProduct } from './feed-store';
import { popcornPath } from './popcorn-path';
import { getProductCopy } from './product-copy';
import { regionHref } from './region-switch';
import { collectionsForBlog, collectionsForComparison } from './related-content';
import { headlineTitle } from './titles';
import { isTrendRegion } from './trend-page';
import { getTrendPage } from './trend-page-store';
import { isWeeklyRegion } from './weekly';
import { isWinterGearRegion } from './winter-gear';
import { isDeskRobotRegion } from './desk-robots';

export interface MatchLookups {
  /** True or false when somebody could say, null when the check failed. */
  sold: (id: string, region: string) => Promise<boolean | null>;
  title: (id: string, region: string) => Promise<string | null>;
  hasGuide: (slug: string, region: string) => Promise<boolean>;
  hasTrend: (slug: string, region: string) => Promise<boolean>;
}

const LOOKUPS: MatchLookups = {
  sold: async (id, region) => {
    const [copy, row] = await Promise.all([getProductCopy(id, region), getFeedProduct(id, region)]);
    if (copy || (row && row.price > 0)) return true;
    const found = await capped(getProductsByIds([id], region, { throwOnFailure: true }).catch(() => null), null, 3000);
    return found && found.length > 0;
  },
  title: async (id, region) => {
    const p = (await getProductCopy(id, region)) ?? (await getFeedProduct(id, region));
    return p ? (p as { originalTitle?: string | null }).originalTitle || p.title : null;
  },
  hasGuide: async (slug, region) => !!(await getBlogPostLive(slug, region)),
  hasTrend: async (slug, region) => (await getTrendPage(slug, region))?.status === 'live',
};

/** The page in region `to` that matches `path`: the same one when that region has it, else the closest. */
export async function matchInRegion(path: string, to: string, look: MatchLookups = LOOKUPS): Promise<string> {
  const home = `/${to}`;
  const popcorn = /^(?:\/[a-z]{2})?\/popcorn-pens(\/ideas)?$/.exec(path);
  if (popcorn) return popcornPath(to, popcorn[1] ? '/ideas' : '');
  const [, from, kind, slug] = /^\/([a-z]{2})\/([a-z-]+)(?:\/([\w-]+))?$/.exec(path) ?? [];
  if (!from) return home;
  const same = slug ? `${home}/${kind}/${slug}` : `${home}/${kind}`;
  const collection = (slugs: string[], hub: string) => (slugs[0] ? `${home}/collection/${slugs[0]}` : `${home}/${hub}`);

  switch (kind) {
    case 'product': {
      if (!slug || !/^\d{10,20}$/.test(slug)) return home;
      // An unanswered check is not a no: the product page asks again itself.
      if ((await look.sold(slug, to)) !== false) return same;
      const title = await look.title(slug, from);
      return title ? `${home}/search?q=${encodeURIComponent(headlineTitle(title))}` : home;
    }
    case 'blog':
      return slug && (await look.hasGuide(slug, to)) ? same : collection(collectionsForBlog(slug ?? ''), 'blog');
    case 'compare': {
      const c = slug ? getComparison(slug) : undefined;
      return c && comparisonServes(c, to) ? same : collection(collectionsForComparison(slug ?? ''), 'compare');
    }
    case 'trend':
      return slug && isTrendRegion(to) && (await look.hasTrend(slug, to)) ? same : `${home}/trend`;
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
