/**
 * Database side of the trend engine: reading the signals the radar ranks, and
 * keeping the guides it writes. Everything fails open: without a database the
 * blog shows only its hand-written guides.
 */
import type { BlogPost } from './blog';
import type { ArticleFacts } from './trend-article';
import { GEO_REGION, type BuyerReading, type SalesReading, type SearchReading } from './trend-radar';
import { medianDailyRate } from './daily-rate';

export type ArticleStatus = 'published' | 'draft' | 'rejected' | 'retired';

export interface StoredArticle {
  slug: string;
  region: string;
  topic: string;
  status: ArticleStatus;
  post: BlogPost;
  problems: string[];
  createdAt: string;
  publishedAt: string | null;
  refreshedAt: string | null;
}

export function db(): any {
  const url = process.env.DATABASE_URL || process.env.NEON_DATABASE_URL;
  if (!url) return null;
  try {
    const { neon } = require('@neondatabase/serverless');
    return neon(url);
  } catch {
    return null;
  }
}

let ensured = false;
export async function ensureTrendTables(sql: any): Promise<void> {
  if (ensured) return;
  await sql`CREATE TABLE IF NOT EXISTS trend_signals (
    geo TEXT NOT NULL, keyword TEXT NOT NULL, seen_on DATE NOT NULL DEFAULT CURRENT_DATE,
    level NUMERIC NOT NULL, growth NUMERIC NOT NULL, PRIMARY KEY (geo, keyword, seen_on))`;
  await sql`ALTER TABLE trend_signals ADD COLUMN IF NOT EXISTS starting BOOLEAN NOT NULL DEFAULT false`;
  await sql`CREATE TABLE IF NOT EXISTS trend_keywords (
    geo TEXT NOT NULL, keyword TEXT NOT NULL, source TEXT NOT NULL, parent TEXT,
    added_on DATE NOT NULL DEFAULT CURRENT_DATE, PRIMARY KEY (geo, keyword))`;
  await sql`CREATE TABLE IF NOT EXISTS trend_articles (
    slug TEXT NOT NULL, region TEXT NOT NULL, topic TEXT NOT NULL, status TEXT NOT NULL,
    post JSONB NOT NULL, facts JSONB, problems JSONB NOT NULL DEFAULT '[]'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(), published_at TIMESTAMPTZ, refreshed_at TIMESTAMPTZ,
    PRIMARY KEY (slug, region))`;
  await sql`CREATE INDEX IF NOT EXISTS trend_articles_region_status ON trend_articles (region, status)`;
  ensured = true;
}

/** Keywords found rising under a broad term, scanned alongside the fixed list for 30 days. */
export async function discoveredKeywords(sql: any, geo: string, limit = 16): Promise<string[]> {
  const rows: Array<{ keyword: string }> = await sql`
    SELECT keyword FROM trend_keywords WHERE geo = ${geo} AND added_on >= CURRENT_DATE - 30
    ORDER BY added_on DESC LIMIT ${limit}`;
  return rows.map((r) => r.keyword);
}

/**
 * Adds a keyword, or renews it. TikTok takes over a keyword another source found, since its topics go
 * live without waiting a week, and no other source takes over or renews a TikTok one until it has expired.
 */
export async function addKeyword(sql: any, geo: string, keyword: string, parent: string, source = 'rising-query'): Promise<void> {
  await sql`INSERT INTO trend_keywords (geo, keyword, source, parent) VALUES (${geo}, ${keyword}, ${source}, ${parent})
    ON CONFLICT (geo, keyword) DO UPDATE SET added_on = CURRENT_DATE,
      source = CASE WHEN 'tiktok' IN (EXCLUDED.source, trend_keywords.source) THEN EXCLUDED.source ELSE trend_keywords.source END,
      parent = CASE WHEN 'tiktok' IN (EXCLUDED.source, trend_keywords.source) THEN EXCLUDED.parent ELSE trend_keywords.parent END
    WHERE EXCLUDED.source = 'tiktok' OR trend_keywords.source <> 'tiktok' OR trend_keywords.added_on < CURRENT_DATE - 30`;
}

/** One row per product page, region, day and assistant that sent a visitor there. */
export async function recordLanding(sql: any, region: string, productId: string, source: string): Promise<void> {
  await sql`CREATE TABLE IF NOT EXISTS assistant_landings (
    product_id TEXT NOT NULL, region TEXT NOT NULL, source TEXT NOT NULL, landed_on DATE NOT NULL DEFAULT CURRENT_DATE,
    n INT NOT NULL DEFAULT 1, PRIMARY KEY (product_id, region, source, landed_on))`;
  await sql`INSERT INTO assistant_landings (product_id, region, source) VALUES (${productId}, ${region}, ${source})
    ON CONFLICT (product_id, region, source, landed_on) DO UPDATE SET n = assistant_landings.n + 1`;
}

/**
 * Products assistants sent visitors to in the last two weeks, with a saved title. Each region's most
 * visited get an even share of the places first, then the most visited overall fill what is left.
 * Throws when the read fails, so an outage is not read as no landings.
 */
export async function landedProducts(sql: any, days = 14, limit = 120): Promise<Array<{ id: string; region: string; title: string }>> {
  const regions = Object.values(GEO_REGION);
  const share = Math.floor(limit / regions.length);
  const rows: Array<{ product_id: string; region: string; title: string }> = await sql`
    SELECT product_id, region, title FROM (
      SELECT l.product_id, l.region, min(c.body->>'title') AS title, sum(l.n) AS visits,
             row_number() OVER (PARTITION BY l.region ORDER BY sum(l.n) DESC, l.product_id) AS place
      FROM assistant_landings l JOIN product_copies c ON c.product_id = l.product_id AND c.region = l.region
      WHERE l.landed_on > CURRENT_DATE - ${days}::int AND l.region = ANY(${regions}::text[]) AND c.body->>'title' <> ''
      GROUP BY l.product_id, l.region) q
    ORDER BY (place <= ${share}::int) DESC, visits DESC, product_id LIMIT ${limit}::int`;
  return rows.map((r) => ({ id: r.product_id, region: r.region, title: r.title }));
}

/** Product types named from recent assistant landings in this region, stored by the trend-sources cron. */
export async function landingKeywords(sql: any, region: string): Promise<string[]> {
  const geo = Object.keys(GEO_REGION).find((g) => GEO_REGION[g] === region);
  if (!geo) return [];
  const rows: Array<{ keyword: string }> = await sql`
    SELECT keyword FROM trend_keywords WHERE source = 'assistant-landing' AND geo = ${geo} AND added_on >= CURRENT_DATE - 2
    ORDER BY added_on DESC, keyword`.then((r: any) => r, () => []);
  return rows.map((r) => r.keyword);
}

/** Keywords added for this region's geo in the last 30 days. */
export async function regionKeywords(sql: any, region: string): Promise<string[]> {
  const geo = Object.keys(GEO_REGION).find((g) => GEO_REGION[g] === region);
  return geo ? discoveredKeywords(sql, geo, 500) : [];
}

/** Search readings for the last two weeks, with the days a keyword started. */
export async function readSearch(sql: any, region: string): Promise<SearchReading[]> {
  const geo = Object.keys(GEO_REGION).find((g) => GEO_REGION[g] === region);
  if (!geo) return [];
  const rows: Array<any> = await sql`
    SELECT geo, keyword, level::float AS level, growth::float AS growth, starting, seen_on::text AS seen_on
    FROM trend_signals WHERE geo = ${geo} AND seen_on >= CURRENT_DATE - 14`;
  return rows.map((r) => ({ geo: r.geo, keyword: r.keyword, level: r.level, growth: r.growth, starting: !!r.starting, seenOn: r.seen_on }));
}

/** Units sold per day this week and the week before (0 when unknown), by medianDailyRate. */
export async function readSales(sql: any, region: string): Promise<SalesReading[]> {
  const rows: Array<{ product_id: string; title: string; s: Array<[string, number, boolean]> }> = await sql`
    SELECT s.product_id, min(f.title) AS title,
           json_agg(json_build_array(to_char(s.seen_on, 'YYYY-MM-DD'), s.volume, s.seen_on > CURRENT_DATE - 7) ORDER BY s.seen_on) AS s
    FROM product_volume_snapshots s
    JOIN feed_products f ON f.product_id = s.product_id AND f.region = ${region}
    WHERE s.region = ${region} AND s.seen_on > CURRENT_DATE - 15
    GROUP BY s.product_id`;
  const out: SalesReading[] = [];
  for (const r of rows) {
    const readings = (r.s || []).map(([day, volume, recent]) => ({ day, volume: Number(volume), recent }));
    const now = medianDailyRate(readings.filter((x) => x.recent));
    if (now == null || now <= 0) continue;
    const before = medianDailyRate(readings.filter((x) => !x.recent));
    out.push({ region, productId: r.product_id, title: r.title, perDayNow: now, perDayBefore: Math.max(0, before ?? 0) });
  }
  return out;
}

/** Our visitors' buy clicks and orders over 28 days, by product title. Tables that do not exist yet read as empty. */
export async function readBuyers(sql: any, region: string): Promise<BuyerReading[]> {
  const out: BuyerReading[] = [];
  const clicks: Array<any> = await sql`
    SELECT COALESCE(f.title, '') AS title, count(*)::int AS n
    FROM affiliate_clicks c LEFT JOIN feed_products f ON f.product_id = c.product_id AND f.region = ${region}
    WHERE c.clicked_at > now() - interval '28 days' AND c.path LIKE ${`/${region}/%`}
    GROUP BY 1`.then((r: any) => r, () => []);
  for (const c of clicks) if (c.title) out.push({ region, title: c.title, clicks: c.n, orders: 0 });
  // A guide's own clicks count toward its topic, so a topic whose guide sells is written about more.
  const guideClicks: Array<any> = await sql`
    SELECT a.topic AS title, count(*)::int AS n
    FROM affiliate_clicks c JOIN trend_articles a ON c.path LIKE '/' || a.region || '/blog/' || a.slug || '%'
    WHERE a.region = ${region} AND c.clicked_at > now() - interval '28 days'
    GROUP BY 1`.then((r: any) => r, () => []);
  for (const c of guideClicks) out.push({ region, title: c.title, clicks: c.n, orders: 0 });
  const orders: Array<any> = await sql`
    SELECT product_title AS title, count(*)::int AS n FROM affiliate_orders
    WHERE created_at > now() - interval '28 days' AND status <> 'Invalid'
      AND (click_path LIKE ${`/${region}/%`} OR (click_path IS NULL AND lower(ship_to_country) = ${region === 'uk' ? 'gb' : region}))
    GROUP BY 1`.then((r: any) => r, () => []);
  for (const o of orders) out.push({ region, title: o.title, clicks: 0, orders: o.n });
  return out;
}

const rowToArticle = (r: any): StoredArticle => ({
  slug: r.slug,
  region: r.region,
  topic: r.topic,
  status: r.status,
  post: r.post,
  problems: r.problems || [],
  createdAt: new Date(r.created_at).toISOString(),
  publishedAt: r.published_at ? new Date(r.published_at).toISOString() : null,
  refreshedAt: r.refreshed_at ? new Date(r.refreshed_at).toISOString() : null,
});

export async function saveArticle(
  sql: any,
  a: { slug: string; region: string; topic: string; status: ArticleStatus; post: BlogPost; facts: ArticleFacts; problems: string[]; refresh?: boolean }
): Promise<void> {
  await ensureTrendTables(sql);
  const published = a.status === 'published';
  await sql`INSERT INTO trend_articles (slug, region, topic, status, post, facts, problems, published_at)
    VALUES (${a.slug}, ${a.region}, ${a.topic}, ${a.status}, ${JSON.stringify(a.post)}::jsonb, ${JSON.stringify(a.facts)}::jsonb, ${JSON.stringify(a.problems)}::jsonb, ${published ? new Date().toISOString() : null})
    ON CONFLICT (slug, region) DO UPDATE SET
      status = EXCLUDED.status, post = EXCLUDED.post, facts = EXCLUDED.facts, problems = EXCLUDED.problems,
      published_at = COALESCE(trend_articles.published_at, EXCLUDED.published_at),
      refreshed_at = ${a.refresh ? new Date().toISOString() : null}`;
}

export async function setStatus(sql: any, slug: string, region: string, status: ArticleStatus): Promise<boolean> {
  await ensureTrendTables(sql);
  const rows = await sql`UPDATE trend_articles SET status = ${status},
      published_at = CASE WHEN ${status} = 'published' THEN COALESCE(published_at, now()) ELSE published_at END
    WHERE slug = ${slug} AND region = ${region} RETURNING slug`;
  return rows.length > 0;
}

export async function listArticles(sql: any, region?: string): Promise<StoredArticle[]> {
  await ensureTrendTables(sql);
  const rows = region
    ? await sql`SELECT * FROM trend_articles WHERE region = ${region} ORDER BY created_at DESC LIMIT 200`
    : await sql`SELECT * FROM trend_articles ORDER BY created_at DESC LIMIT 200`;
  return rows.map(rowToArticle);
}

/** Topics already drafted, published or turned down in a region, so the cron moves on to the next one. */
export async function usedTopics(sql: any, region: string): Promise<Set<string>> {
  // A topic turned down by the checks gets another try after two weeks: the listings will have changed.
  const rows: Array<{ topic: string }> = await sql`SELECT topic FROM trend_articles WHERE region = ${region}
    AND (status <> 'rejected' OR created_at > now() - interval '14 days')`;
  return new Set(rows.map((r) => r.topic));
}

/** Clicks out of each guide over 28 days: the measure the cron uses to choose what to refresh first. */
export async function articleClicks(sql: any): Promise<Map<string, number>> {
  const rows: Array<any> = await sql`
    SELECT a.region, a.slug, count(c.*)::int AS n
    FROM trend_articles a LEFT JOIN affiliate_clicks c
      ON c.path LIKE '/' || a.region || '/blog/' || a.slug || '%' AND c.clicked_at > now() - interval '28 days'
    WHERE a.status = 'published' GROUP BY 1, 2`.then((r: any) => r, () => []);
  return new Map(rows.map((r) => [`${r.region}/${r.slug}`, r.n]));
}

interface PostRow { post: BlogPost; region: string; published_at: string; refreshed_at: string | null }

const asPost = (r: PostRow): BlogPost => ({
  ...r.post,
  regions: [r.region],
  publishDate: new Date(r.published_at).toISOString().slice(0, 10),
  ...(r.refreshed_at ? { updatedDate: new Date(r.refreshed_at).toISOString().slice(0, 10) } : {}),
});

const CACHE_MS = 5 * 60 * 1000;
let cache: { at: number; posts: BlogPost[] } | null = null;

/**
 * Published guides, every region. Bounded and cached: a slow or missing
 * database leaves the blog with its hand-written guides, never an error.
 */
export async function publishedTrendPosts(): Promise<BlogPost[]> {
  if (cache && Date.now() - cache.at < CACHE_MS) return cache.posts;
  const sql = db();
  if (!sql) return [];
  const read = (async () => {
    const rows: PostRow[] = await sql`
      SELECT post, region, published_at, refreshed_at FROM trend_articles WHERE status = 'published' ORDER BY published_at DESC LIMIT 300`;
    return rows.map(asPost);
  })().catch(() => null);
  const posts = await Promise.race([read, new Promise<null>((r) => setTimeout(() => r(null), 800))]);
  if (posts) cache = { at: Date.now(), posts };
  return posts ?? cache?.posts ?? [];
}

/** One guide read straight from the table, for a guide newer than this server's cached list. Null on a failed read. */
export async function freshTrendPost(slug: string, region: string): Promise<BlogPost | null> {
  const sql = db();
  if (!sql || !/^[a-z0-9-]{3,120}$/.test(slug)) return null;
  const read = sql`SELECT post, region, published_at, refreshed_at FROM trend_articles
    WHERE slug = ${slug} AND region = ${region} AND status = 'published'`.then((rows: any[]) => (rows[0] ? asPost(rows[0]) : null), () => null);
  return Promise.race([read, new Promise<null>((r) => setTimeout(() => r(null), 800))]);
}

/** A refresh that failed its check still counts as tried, so the same guide is not redrafted every day. */
export async function markTried(sql: any, slug: string, region: string): Promise<void> {
  await sql`UPDATE trend_articles SET refreshed_at = now() WHERE slug = ${slug} AND region = ${region}`;
}
