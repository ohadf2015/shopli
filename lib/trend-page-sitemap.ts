import { SITE_URL } from './seo';
import { isTrendRegion } from './trend-page';
import { liveTrendPages, type StoredTrendPage } from './trend-page-store';
import { liveThemes, themePath } from './trend-themes';

/** Every live trend page, read once per sitemap render. Fails open to none. */
export const liveTrendPagesForSitemap = (): Promise<StoredTrendPage[]> => liveTrendPages().catch(() => []);

/** Live trend pages for one region, and the hub when it has at least three. Held pages are noindex and never listed. */
export function trendSitemapUrls(region: string, live: StoredTrendPage[]): Array<{ loc: string; changefreq: 'daily' | 'weekly'; priority: number; lastmod?: string; images?: string[] }> {
  if (!isTrendRegion(region)) return [];
  const pages = live.filter((p) => p.region === region);
  const urls: Array<{ loc: string; changefreq: 'daily' | 'weekly'; priority: number; lastmod?: string; images?: string[] }> = pages.map((p) => ({
    loc: `${SITE_URL}/${region}/trend/${p.slug}`,
    changefreq: 'weekly' as const,
    priority: 0.7,
    lastmod: p.refreshedOn,
    images: p.body.listings[0]?.imageUrl ? [p.body.listings[0].imageUrl] : [],
  }));
  if (pages.length >= 3) urls.unshift({ loc: `${SITE_URL}/${region}/trend`, changefreq: 'daily', priority: 0.8 });
  return urls;
}

/** Trend theme pages for one region. The US and UK copies stay out of Google, like the guides. */
export function themeSitemapUrls(region: string, date: Date = new Date()): Array<{ loc: string; changefreq: 'daily'; priority: number; lastmod: string; hidden: boolean }> {
  return liveThemes(region, date).map((t) => ({
    loc: `${SITE_URL}${themePath(region, t.slug)}`,
    changefreq: 'daily' as const,
    priority: 0.8,
    lastmod: t.readOn,
    hidden: region === 'us' || region === 'uk',
  }));
}
