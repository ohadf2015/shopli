/**
 * Database side of the trend pages. Fails open: without a database there are
 * no trend pages, and every route that reads them answers 404 or an empty hub.
 */
import { MISPRICED_FROM, MISPRICED_UNTIL } from './verdict';
import type { DayVolume } from './daily-rate';
import { db } from './trend-store';
import type { TrendListing, TrendPageBody, TrendPageStatus } from './trend-page';
import { toPublicProduct } from './public-product';
import { reviewsOn } from './reviews-switch';
import { capped } from './api-cache';
import { readPriceHistories } from './trend-velocity';
import { trendView, type TrendView } from './trend-view';

export interface StoredTrendPage {
  slug: string;
  region: string;
  topic: string;
  status: TrendPageStatus;
  body: TrendPageBody;
  problems: string[];
  createdOn: string;
  liveOn: string | null;
  refreshedOn: string;
}

let ensured = false;
export async function ensureTrendPagesTable(sql: any): Promise<void> {
  if (ensured) return;
  await sql`CREATE TABLE IF NOT EXISTS trend_pages (
    slug TEXT NOT NULL, region TEXT NOT NULL, topic TEXT NOT NULL, status TEXT NOT NULL,
    body JSONB NOT NULL, problems JSONB NOT NULL DEFAULT '[]'::jsonb,
    created_on DATE NOT NULL DEFAULT CURRENT_DATE, live_on DATE, refreshed_on DATE NOT NULL DEFAULT CURRENT_DATE,
    PRIMARY KEY (slug, region))`;
  await sql`CREATE INDEX IF NOT EXISTS trend_pages_region_status ON trend_pages (region, status)`;
  ensured = true;
}

const day = (d: unknown) => (d ? new Date(d as string).toISOString().slice(0, 10) : null);

function toPage(r: any): StoredTrendPage {
  return {
    slug: r.slug,
    region: r.region,
    topic: r.topic,
    status: r.status,
    body: Array.isArray(r.body?.listings) ? { ...r.body, listings: r.body.listings.map((l: TrendListing) => toPublicProduct(reviewsOn() ? l : { ...l, reviews: null }, r.region)) } : r.body,
    problems: Array.isArray(r.problems) ? r.problems : [],
    createdOn: day(r.created_on)!,
    liveOn: day(r.live_on),
    refreshedOn: day(r.refreshed_on)!,
  };
}

export async function listTrendPages(sql: any, region?: string, status?: TrendPageStatus): Promise<StoredTrendPage[]> {
  await ensureTrendPagesTable(sql);
  const rows = await sql`SELECT * FROM trend_pages
    WHERE (${region ?? null}::text IS NULL OR region = ${region ?? null})
      AND (${status ?? null}::text IS NULL OR status = ${status ?? null})
    ORDER BY live_on DESC NULLS LAST, created_on DESC`;
  return rows.map(toPage);
}

export async function getTrendPage(slug: string, region: string, sql: any = db()): Promise<StoredTrendPage | null> {
  if (!sql) return null;
  try {
    await ensureTrendPagesTable(sql);
    const rows = await sql`SELECT * FROM trend_pages WHERE slug = ${slug} AND region = ${region}`;
    return rows[0] ? toPage(rows[0]) : null;
  } catch {
    return null;
  }
}

/** Live pages, newest first. Empty without a database. */
export async function liveTrendPages(region?: string, sql: any = db()): Promise<StoredTrendPage[]> {
  if (!sql) return [];
  try {
    return await listTrendPages(sql, region, 'live');
  } catch {
    return [];
  }
}

export async function saveTrendPage(
  sql: any,
  page: { slug: string; region: string; topic: string; status: TrendPageStatus; body: TrendPageBody; problems: string[] }
): Promise<void> {
  await ensureTrendPagesTable(sql);
  await sql`INSERT INTO trend_pages (slug, region, topic, status, body, problems, live_on)
    VALUES (${page.slug}, ${page.region}, ${page.topic}, ${page.status}, ${JSON.stringify(page.body)}::jsonb, ${JSON.stringify(page.problems)}::jsonb,
            ${page.status === 'live' ? new Date().toISOString().slice(0, 10) : null}::date)
    ON CONFLICT (slug, region) DO UPDATE SET
      status = EXCLUDED.status, body = EXCLUDED.body, problems = EXCLUDED.problems, refreshed_on = CURRENT_DATE,
      live_on = CASE WHEN EXCLUDED.status = 'live' THEN COALESCE(trend_pages.live_on, CURRENT_DATE) ELSE trend_pages.live_on END`;
}

export async function setTrendPageStatus(sql: any, slug: string, region: string, status: TrendPageStatus): Promise<boolean> {
  await ensureTrendPagesTable(sql);
  const rows = await sql`UPDATE trend_pages SET status = ${status} WHERE slug = ${slug} AND region = ${region} RETURNING slug`;
  return rows.length > 0;
}

/** Our own daily readings (order count and price) of the given listings over the last month. */
export async function readTracked(sql: any, region: string, ids: string[]): Promise<Map<string, Array<DayVolume & { price: number | null }>>> {
  const out = new Map<string, Array<DayVolume & { price: number | null }>>();
  if (!ids.length) return out;
  const rows: Array<{ product_id: string; s: Array<[string, number, number | null]> }> = await sql`
    SELECT product_id, json_agg(json_build_array(to_char(seen_on, 'YYYY-MM-DD'), volume,
             CASE WHEN ${region}::text = 'us' OR seen_on < ${MISPRICED_FROM}::date OR seen_on >= ${MISPRICED_UNTIL}::date THEN price END) ORDER BY seen_on) AS s
    FROM product_volume_snapshots
    WHERE region = ${region} AND product_id = ANY(${ids}::text[]) AND seen_on >= CURRENT_DATE - 30
    GROUP BY product_id`;
  for (const r of rows) {
    out.set(r.product_id, (r.s || []).map(([d, v, p]) => ({ day: d, volume: Number(v), price: p == null ? null : Number(p) })));
  }
  return out;
}

/** A stored page with today's prices and verdicts. A slow or failed read costs the page its verdicts, never the page. */
export async function readTrendView(body: TrendPageBody, region: string, sql: any = db()): Promise<TrendView> {
  const ids = body.listings.map((l) => l.id);
  return trendView(body, sql ? await capped(readPriceHistories(sql, ids, region), null, 2500) : null);
}
