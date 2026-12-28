import { DESK_ROBOT_KINDS, deskRobotPath, isDeskRobotRegion } from '../lib/desk-robots';
import { WINTER_GEAR_KINDS, isWinterGearRegion, winterGearPath } from '../lib/winter-gear';
import { isMallPageRegion, mallPagePath } from '../lib/mall-page';
import { popcornPath } from '../lib/popcorn-path';
import { GetServerSideProps } from 'next';
import { REGIONS } from '../lib/regions';
import { cacheIfNotEmpty } from '../lib/cache';
import { SITE_URL, getCollectionOgImage, isEnglishCopy } from '../lib/seo';
import { GOOGLE_RULES_SINCE, hideCollectionFromGoogle } from '../lib/index-policy';
import { COLLECTION_CONTENT, listedCollections } from '../lib/collection-content';
import { getFeaturedPromos } from '../lib/aliexpress';
import { capped } from '../lib/api-cache';
import { activeCampaigns, parseCampaigns } from '../lib/campaigns';
import { GOOGLE_HOW_TO, MARKETPLACE_HOW_TOS } from '../lib/landed-guide';
import { isWeeklyRegion, issueDates } from '../lib/weekly';
import { liveTrendPagesForSitemap, themeSitemapUrls, trendSitemapUrls } from '../lib/trend-page-sitemap';
import { earlyListedRegions } from '../lib/early-store';
import { listIndexableProductPages } from '../lib/index-pages';
import { SALE_REPORT } from '../lib/sale-report';
import { SALE_REPORT_INDEXED_REGIONS, saleReportPath } from '../lib/sale-report-copy';
import { GIFT_REGIONS, liveGiftThemes } from '../lib/gifts';
const { ENDED_PRODUCTS } = require('../lib/ended-products') as { ENDED_PRODUCTS: Record<string, unknown> };

function xmlEncode(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/\"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

interface SitemapUrl {
  loc: string;
  changefreq: 'always' | 'hourly' | 'daily' | 'weekly' | 'monthly' | 'yearly' | 'never';
  priority: number;
  lastmod?: string;
  images?: string[];
  /** Out of Google. Left out: the shared rule for the US and UK copies decides. */
  hidden?: boolean;
}

function buildUrlEntry(u: SitemapUrl): string {
  const imageTags = (u.images || [])
    .filter((img) => img)
    .map(
      (img) =>
        `    <image:image><image:loc>${xmlEncode(img)}</image:loc></image:image>`
    )
    .join('\n');

  return `  <url>
    <loc>${xmlEncode(u.loc)}</loc>
${u.lastmod ? `    <lastmod>${u.lastmod}</lastmod>\n` : ''}    <changefreq>${u.changefreq}</changefreq>
    <priority>${u.priority.toFixed(1)}</priority>${imageTags ? '\n' + imageTags : ''}
  </url>`;
}

/** A page Google was told to drop changed on the day it got the tag, and Google has to come back to see it. */
function withGoogleDate(u: SitemapUrl): SitemapUrl {
  const hidden = u.hidden ?? isEnglishCopy(new URL(u.loc).pathname);
  return hidden && (u.lastmod ?? '') < GOOGLE_RULES_SINCE ? { ...u, lastmod: GOOGLE_RULES_SINCE } : u;
}

const READ_CAP_MS = 4000;

export const getServerSideProps: GetServerSideProps = async ({ res }) => {
  const { getAllCollections } = await import('../lib/collections').catch(() => ({
    getAllCollections: () => [] as Array<{ slug: string; name?: Record<string, string>; image?: string }>,
  }));
  const { getAllMoodboardSlugs } = await import('../lib/moodboards').catch(() => ({
    getAllMoodboardSlugs: () => [] as string[],
  }));
  const { comparisons, comparisonServes } = await import('../lib/comparisons');
  const { getBlogPostsForRegion, getBlogPostsForRegionLive, blogPostNativeRegions } = await import('../lib/blog').catch(() => ({
    getBlogPostsForRegion: (_r: string) => [] as Array<{ slug: string; publishDate?: string; updatedDate?: string }>,
    getBlogPostsForRegionLive: async (_r: string) => [] as Array<{ slug: string; publishDate?: string; updatedDate?: string }>,
    blogPostNativeRegions: (_p: unknown) => [] as string[],
  }));

  // lastmod: today only for the home pages, /trending and /deals, where the day's picks are the page.
  // Everything else carries the date its content changed, or none: a page dated today every day
  // teaches search engines to ignore the field, and half the list claimed that.
  const now = new Date();
  const today = now.toISOString().split('T')[0];
  const regionCodes = Object.keys(REGIONS);

  const collections = listedCollections(getAllCollections());
  const moodSlugs = getAllMoodboardSlugs();
  // Time-boxed: a slow read leaves its pages out, and the route does not cache that.
  const [earlyIn, promos, trendLive, products, blogPosts] = await Promise.all([
    capped(earlyListedRegions(), new Set<string>(), READ_CAP_MS),
    capped(getFeaturedPromos(), [], READ_CAP_MS),
    capped(liveTrendPagesForSitemap(), [], READ_CAP_MS),
    capped(listIndexableProductPages(), [], READ_CAP_MS),
    Promise.all(regionCodes.map((region) => getBlogPostsForRegionLive(region))),
  ]);
  // Between sales the page is a countdown and noindexes itself.
  const saleLive = activeCampaigns(parseCampaigns(promos, now.getTime()), now.getTime()).length > 0;

  const urls: SitemapUrl[] = [];

  // Top-level aggregated deals page (absorbs legacy smart-shopping-il equity via registrar 301s)
  urls.push({
    loc: `${SITE_URL}/deals`,
    changefreq: 'daily',
    priority: 0.9,
    lastmod: today,
  });

  urls.push({
    loc: `${SITE_URL}/ai-info`,
    changefreq: 'monthly',
    priority: 0.5,
  });

  urls.push({
    loc: `${SITE_URL}/agents`,
    changefreq: 'monthly',
    priority: 0.4,
  });

  // Israel import calculator and the per-store guides
  urls.push({
    loc: `${SITE_URL}/landed`,
    changefreq: 'weekly',
    priority: 0.85,
  });
  for (const m of MARKETPLACE_HOW_TOS) {
    urls.push({
      loc: `${SITE_URL}${m.path}`,
      hidden: m.id !== GOOGLE_HOW_TO,
      changefreq: 'weekly',
      priority: 0.7,
    });
  }

  // Regional homepages
  for (const region of regionCodes) {
    urls.push({
      loc: `${SITE_URL}/${region}`,
      changefreq: 'daily',
      priority: 1.0,
      lastmod: today,
    });
    // Trending hub — updated daily, high-intent discovery page
    urls.push({
      loc: `${SITE_URL}/${region}/trending`,
      changefreq: 'daily',
      priority: 0.9,
      lastmod: today,
      images: [getCollectionOgImage('trending', 'Trending Products 2026', 'en')],
    });
    if (saleLive) {
      urls.push({
        loc: `${SITE_URL}/${region}/sales`,
        changefreq: 'daily',
        priority: 0.8,
        lastmod: today,
      });
    }
    // The other hubs stay unlisted while the Google rules of 19 December are being graded (to mid-March 2027).
    if (region === 'il') urls.push({ loc: `${SITE_URL}${popcornPath(region)}`, changefreq: 'daily', priority: 0.8, images: [`${SITE_URL}/popcorn/hero.webp`] });
    urls.push({ loc: `${SITE_URL}${popcornPath(region, '/ideas')}`, changefreq: 'monthly', priority: 0.6 });
    urls.push({ loc: `${SITE_URL}/${region}/winter`, changefreq: 'daily', priority: 0.8 });
    // The page about the 3D mall, in English and Hebrew like the mall's own previews.
    if (isMallPageRegion(region)) {
      urls.push({ loc: `${SITE_URL}${mallPagePath(region)}`, changefreq: 'daily', priority: 0.8, images: ['hall-night', 'row', 'hall-day'].map((f) => `${SITE_URL}/mall/${f}.webp`) });
    }
    // Winter gear guides are written in English and Hebrew only.
    if (isWinterGearRegion(region)) {
      for (const kind of WINTER_GEAR_KINDS) urls.push({ loc: `${SITE_URL}${winterGearPath(region, kind)}`, changefreq: 'daily', priority: 0.7 });
    }
    // AI desk robot pages are written in English and Hebrew only.
    if (isDeskRobotRegion(region)) {
      urls.push({ loc: `${SITE_URL}${deskRobotPath(region)}`, changefreq: 'daily', priority: 0.8 });
      for (const kind of DESK_ROBOT_KINDS) urls.push({ loc: `${SITE_URL}${deskRobotPath(region, kind)}`, changefreq: 'daily', priority: 0.7 });
    }
    // Trend pages that passed their gates, and their hub once it lists three (lib/trend-page-sitemap.ts).
    urls.push(...trendSitemapUrls(region, trendLive), ...themeSitemapUrls(region));
    if (earlyIn.has(region)) urls.push({ loc: `${SITE_URL}/${region}/early`, changefreq: 'daily', priority: 0.8 });
    // Gift edits are written in every site language, so every region lists them.
    if ((GIFT_REGIONS as readonly string[]).includes(region)) {
      urls.push({ loc: `${SITE_URL}/${region}/gifts`, changefreq: 'weekly', priority: 0.8 });
      for (const theme of liveGiftThemes()) {
        urls.push({ loc: `${SITE_URL}/${region}/gifts/${theme.slug}`, changefreq: 'daily', priority: 0.7 });
      }
    }
    // Collections hub — links every collection page, grouped by theme
    urls.push({
      loc: `${SITE_URL}/${region}/collections`,
      changefreq: 'weekly',
      priority: 0.8,
    });
    // /{region}/compare hub is always empty-state + noindex without ?ids= —
    // keep it out of the sitemap (t_bc8dc5f7 kill dead SEO compare landings).
    // Indexed compare URLs are the /compare/<slug> articles below.
    // Legal pages
    urls.push({
      loc: `${SITE_URL}/${region}/about`,
      changefreq: 'monthly',
      priority: 0.5,
    });
    urls.push({
      loc: `${SITE_URL}/${region}/privacy`,
      changefreq: 'monthly',
      priority: 0.5,
    });
    urls.push({
      loc: `${SITE_URL}/${region}/terms`,
      changefreq: 'monthly',
      priority: 0.5,
    });
    urls.push({
      loc: `${SITE_URL}/${region}/contact`,
      changefreq: 'monthly',
      priority: 0.5,
    });
  }

  // Blog index pages
  for (const region of regionCodes) {
    // The index changes when a post is published.
    urls.push({
      loc: `${SITE_URL}/${region}/blog`,
      changefreq: 'weekly',
      priority: 0.8,
      lastmod: getBlogPostsForRegion(region)[0]?.publishDate?.slice(0, 10),
    });
  }

  // The AliExpress-alternative finder; its copy exists in English and Hebrew only.
  for (const region of regionCodes) {
    if (['en', 'he'].includes(REGIONS[region].lang)) {
      urls.push({ loc: `${SITE_URL}/${region}/alternative`, changefreq: 'weekly', priority: 0.7 });
    }
  }

  // The Shopli Weekly: the current issue at /weekly, each past Sunday at its
  // own date. Issues are rebuilt from our snapshots, so these never 404.
  {
    const dates = issueDates(today);
    for (const region of regionCodes) {
      if (!isWeeklyRegion(region) || !dates.length) continue;
      urls.push({ loc: `${SITE_URL}/${region}/weekly`, changefreq: 'weekly', priority: 0.8, lastmod: dates[0] });
      for (const d of dates.slice(1)) {
        urls.push({ loc: `${SITE_URL}/${region}/weekly/${d}`, changefreq: 'yearly', priority: 0.4, lastmod: d });
      }
    }
  }

  // Israel weekly AliExpress deals page (Hebrew), rebuilt from the same weekly snapshots.
  if (issueDates(today).length) {
    urls.push({ loc: `${SITE_URL}/il/aliexpress-deals`, changefreq: 'weekly', priority: 0.8, lastmod: issueDates(today)[0] });
  }

  // The 12.12 report: it builds itself from our snapshots, so it never 404s.
  for (const region of regionCodes) {
    if (!(SALE_REPORT_INDEXED_REGIONS as readonly string[]).includes(region)) continue;
    urls.push({ loc: `${SITE_URL}/${region}${saleReportPath}`, changefreq: 'daily', priority: 0.8, lastmod: today > SALE_REPORT.saleTo ? SALE_REPORT.saleTo : today });
  }

  // Collection pages
  for (const region of regionCodes) {
    const lang = REGIONS[region]?.lang || 'en';
    for (const coll of collections) {
      const name =
        coll.name?.[lang] ||
        coll.name?.en ||
        (coll as any).tag?.[lang] ||
        (coll as any).tag?.en ||
        coll.slug;
      const og = getCollectionOgImage(coll.slug, name, lang);
      const staticImg =
        coll.image && !coll.image.startsWith('http')
          ? `${SITE_URL}${coll.image}`
          : coll.image;
      urls.push({
        loc: `${SITE_URL}/${region}/collection/${coll.slug}`,
        hidden: hideCollectionFromGoogle(COLLECTION_CONTENT[coll.slug] || null, lang) || undefined,
        changefreq: 'daily',
        priority: 0.8,
        images: [og, staticImg].filter(Boolean) as string[],
      });
    }
  }

  // Mood board pages
  for (const region of regionCodes) {
    for (const slug of moodSlugs) {
      urls.push({
        loc: `${SITE_URL}/${region}/mood/${slug}`,
        changefreq: 'weekly',
        priority: 0.7,
      });
    }
  }

  // Comparison pages
  for (const region of regionCodes) {
    for (const c of comparisons.filter((c) => comparisonServes(c, region))) {
      urls.push({
        loc: `${SITE_URL}/${region}/compare/${c.slug}`,
        hidden: comparisonServes(c, 'eu') ? undefined : false,
        changefreq: 'weekly',
        priority: 0.6,
      });
    }
  }

  // Product detail pages: only those with real data that are the canonical page
  // of their family (lib/index-policy.ts), in every region. Ended listings never go in.
  for (const p of products) {
    if (!regionCodes.includes(p.region) || ENDED_PRODUCTS[p.productId]) continue;
    urls.push({
      loc: `${SITE_URL}/${p.region}/product/${p.productId}`,
      changefreq: 'daily',
      priority: p.demand ? 0.8 : 0.6,
      lastmod: p.seenOn,
      images: p.imageUrl ? [p.imageUrl] : [],
    });
  }

  // Blog posts — per region, since a region-restricted post 404s elsewhere and
  // listing it for all nine would put eight dead URLs in the sitemap.
  for (const [i, region] of regionCodes.entries()) {
    for (const post of blogPosts[i]) {
      if (!blogPostNativeRegions(post as any).includes(region)) continue;
      const { slug, publishDate, updatedDate } = post;
      urls.push({
        loc: `${SITE_URL}/${region}/blog/${slug}`,
        hidden: blogPostNativeRegions(post as any).includes('eu') ? undefined : false,
        changefreq: 'monthly',
        priority: 0.6,
        lastmod: (updatedDate || publishDate)?.slice(0, 10),
      });
    }
  }

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
${urls.map((u) => buildUrlEntry(withGoogleDate(u))).join('\n')}
</urlset>`;

  res.setHeader('Content-Type', 'application/xml; charset=utf-8');
  // Fresh sitemap: revalidate hourly, serve stale for a day.
  // Do not send X-Robots-Tag here: sitemaps must be trusted by crawlers.
  // A failed read yields a sitemap missing URLs. Never cache that for an hour:
  // a short sitemap tells Google the pages were removed.
  cacheIfNotEmpty(res, promos.length > 0 && trendLive.length > 0 && products.length > 0, 'public, s-maxage=3600, stale-while-revalidate=86400');
  res.write(xml);
  res.end();

  return { props: {} };
};

export default function SitemapPage() {
  return null;
}