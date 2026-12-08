import { popcornPath } from '../lib/popcorn-path';
import { GetServerSideProps } from 'next';
import { REGIONS } from '../lib/regions';
import { cacheIfNotEmpty } from '../lib/cache';
import { SITE_URL, getCollectionOgImage } from '../lib/seo';
import { COLLECTION_CONTENT } from '../lib/collection-content';
import { searchCollection, getFeaturedPromos } from '../lib/aliexpress';
import { activeCampaigns, parseCampaigns } from '../lib/campaigns';
import { MARKETPLACE_HOW_TOS } from '../lib/landed-guide';
import { isWeeklyRegion, issueDates } from '../lib/weekly';
import { SALE_REPORT } from '../lib/sale-report';
import { SALE_REPORT_INDEXED_REGIONS, saleReportPath } from '../lib/sale-report-copy';
import { listDemandPages } from '../lib/product-copy';
import { listCataloguePages } from '../lib/feed-store';
import { GIFT_REGIONS, GIFT_THEMES } from '../lib/gifts';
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

export const getServerSideProps: GetServerSideProps = async ({ res }) => {
  const { getAllCollections } = await import('../lib/collections').catch(() => ({
    getAllCollections: () => [] as Array<{ slug: string; name?: Record<string, string>; image?: string }>,
  }));
  const { getAllMoodboardSlugs } = await import('../lib/moodboards').catch(() => ({
    getAllMoodboardSlugs: () => [] as string[],
  }));
  const { getAllComparisonSlugs } = await import('../lib/comparisons').catch(() => ({
    getAllComparisonSlugs: () => [] as string[],
  }));
  const { getBlogPostsForRegion, getBlogPostsForRegionLive, blogPostNativeRegions } = await import('../lib/blog').catch(() => ({
    getBlogPostsForRegion: (_r: string) => [] as Array<{ slug: string; publishDate?: string; updatedDate?: string }>,
    getBlogPostsForRegionLive: async (_r: string) => [] as Array<{ slug: string; publishDate?: string; updatedDate?: string }>,
    blogPostNativeRegions: (_p: unknown) => [] as string[],
  }));

  // lastmod: today only for pages whose content is live AliExpress data
  // (prices and picks change daily). Static pages carry their real date or no
  // lastmod at all — stamping every URL with today taught Google to ignore the
  // field, including on the guides where it is true.
  const now = new Date();
  const today = now.toISOString().split('T')[0];
  const regionCodes = Object.keys(REGIONS);

  const collections = getAllCollections();
  const moodSlugs = getAllMoodboardSlugs();
  const compareSlugs = getAllComparisonSlugs();
  // Between sales the page is a countdown and noindexes itself.
  const saleLive =
    activeCampaigns(parseCampaigns(await getFeaturedPromos().catch(() => []), now.getTime()), now.getTime()).length > 0;

  // Collect dynamic product IDs from all collections (AliExpress API)
  // so PDP pages for live deal products appear in the sitemap.
  // Also track which collections returned ≥1 product to filter the sitemap.
  const dynamicProductIds = new Set<string>();
  const collectionsWithProducts = new Set<string>();
  const collectionsWithContent = new Set(Object.keys(COLLECTION_CONTENT));
  const collectionDefs = getAllCollections().filter(
    (c: any) => c.keywords && c.keywords.length > 0
  );
  await Promise.allSettled(
    collectionDefs.map(async (coll: any) => {
      const products = await searchCollection('il', [coll.keywords![0]], 4);
      for (const p of products) {
        if (p.id) {
          dynamicProductIds.add(p.id);
          collectionsWithProducts.add(coll.slug);
        }
      }
    })
  );
  // Only products the live catalogue returned. The four demo ids used to be
  // merged in here, but they are placeholder listings with made-up ratings and
  // review counts that never appear in the live catalogue, and their buy
  // button has no promotion link behind it, so a visit through them earns
  // nothing.
  const allProductIds = [...dynamicProductIds];

  const urls: SitemapUrl[] = [];

  // Top-level aggregated deals page (absorbs legacy smart-shopping-il equity via registrar 301s)
  urls.push({
    loc: `${SITE_URL}/deals`,
    changefreq: 'daily',
    priority: 0.9,
    lastmod: today,
  });

  urls.push({
    loc: `${SITE_URL}/entity-map`,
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
    lastmod: today,
  });
  for (const m of MARKETPLACE_HOW_TOS) {
    urls.push({
      loc: `${SITE_URL}${m.path}`,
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
    urls.push(
      { loc: `${SITE_URL}${popcornPath(region)}`, changefreq: 'daily', priority: 0.8, images: [`${SITE_URL}/popcorn/hero.webp`] },
      { loc: `${SITE_URL}${popcornPath(region, '/ideas')}`, changefreq: 'monthly', priority: 0.6 },
    );
    urls.push({ loc: `${SITE_URL}/${region}/winter`, changefreq: 'daily', priority: 0.8, lastmod: today });
    // Gift edits are written in every site language, so every region lists them.
    if ((GIFT_REGIONS as readonly string[]).includes(region)) {
      urls.push({ loc: `${SITE_URL}/${region}/gifts`, changefreq: 'weekly', priority: 0.8, lastmod: today });
      for (const theme of GIFT_THEMES) {
        urls.push({ loc: `${SITE_URL}/${region}/gifts/${theme.slug}`, changefreq: 'daily', priority: 0.7, lastmod: today });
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

  // Collection pages — only include slugs that have either editorial content
  // (always valuable regardless of product availability) or returned ≥1 product
  // from the AliExpress API scan. This prevents soft-404 crawl waste.
  for (const region of regionCodes) {
    const lang = REGIONS[region]?.lang || 'en';
    for (const coll of collections) {
      if (!collectionsWithContent.has(coll.slug) && !collectionsWithProducts.has(coll.slug)) {
        continue;
      }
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
        changefreq: 'daily',
        priority: 0.8,
        lastmod: today,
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
        lastmod: today,
      });
    }
  }

  // Comparison pages
  for (const region of regionCodes) {
    for (const slug of compareSlugs) {
      urls.push({
        loc: `${SITE_URL}/${region}/compare/${slug}`,
        changefreq: 'weekly',
        priority: 0.6,
        lastmod: today,
      });
    }
  }

  // Product detail pages — static demo catalog + dynamic AliExpress deals.
  // Dynamic product IDs are collected at generation time from all collection
  // keyword searches (see above). 9 locale alternates per product.
  // Live-search ids were found by an IL search, so only IL is certain to resolve
  // them: the other regions' by-id lookups return nothing for some (a 404 URL in
  // the sitemap, e.g. /uk/product/1005007938028376). Those regions list what
  // their own sweep stored (the catalogue below). Ended listings never go in.
  for (const region of regionCodes.filter((r) => r === 'il')) {
    for (const pid of allProductIds.filter((id) => !ENDED_PRODUCTS[id])) {
      urls.push({
        loc: `${SITE_URL}/${region}/product/${pid}`,
        changefreq: 'weekly',
        priority: 0.7,
        lastmod: today,
      });
    }
  }

  // Pages people reached or asked about, then each region's own swept catalogue. Time-boxed: a slow
  // database leaves the sitemap as above.
  const listed = new Set(urls.map((u) => u.loc));
  const within = <T,>(work: Promise<T[]>) =>
    Promise.race([work, new Promise<T[]>((resolve) => setTimeout(() => resolve([]), 2500))]);
  const [demand, catalogue] = await Promise.all([within(listDemandPages()), within(listCataloguePages())]);
  const addProduct = (region: string, id: string, priority: number, lastmod: string, image: string) => {
    const loc = `${SITE_URL}/${region}/product/${id}`;
    if (!regionCodes.includes(region) || listed.has(loc) || ENDED_PRODUCTS[id]) return;
    listed.add(loc);
    urls.push({ loc, changefreq: 'daily', priority, lastmod, images: image ? [image] : [] });
  };
  for (const d of demand) addProduct(d.region, d.productId, 0.8, d.savedOn, d.imageUrl);
  for (const c of catalogue) addProduct(c.region, c.productId, 0.6, c.seenOn, c.imageUrl);

  // Blog posts — per region, since a region-restricted post 404s elsewhere and
  // listing it for all nine would put eight dead URLs in the sitemap.
  for (const region of regionCodes) {
    for (const post of await getBlogPostsForRegionLive(region)) {
      if (!blogPostNativeRegions(post as any).includes(region)) continue;
      const { slug, publishDate, updatedDate } = post;
      urls.push({
        loc: `${SITE_URL}/${region}/blog/${slug}`,
        changefreq: 'monthly',
        priority: 0.6,
        lastmod: (updatedDate || publishDate)?.slice(0, 10),
      });
    }
  }

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
${urls.map(buildUrlEntry).join('\n')}
</urlset>`;

  res.setHeader('Content-Type', 'application/xml; charset=utf-8');
  // Fresh sitemap: revalidate hourly, serve stale for a day.
  // Do not send X-Robots-Tag here: sitemaps must be trusted by crawlers.
  // A rate-limited sweep or a slow database yields a sitemap missing product URLs. Never cache
  // that for an hour — a short sitemap tells Google the pages were removed.
  cacheIfNotEmpty(res, dynamicProductIds.size > 0 && catalogue.length > 0, 'public, s-maxage=3600, stale-while-revalidate=86400');
  res.write(xml);
  res.end();

  return { props: {} };
};

export default function SitemapPage() {
  return null;
}