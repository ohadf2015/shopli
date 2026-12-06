import type { GmcFeedItem } from './gmc-feed';
import { getHebrewTitles } from './hebrew-titles';
import { mergeCatalogue, type CatalogueRow } from './recommend';
import { COPY_MAX_AGE_DAYS } from './product-copy';
import { isValidRegion } from './regions';

/**
 * First-party product cache behind the Google Merchant Center feed.
 *
 * The feed route used to fan out a live AliExpress search per collection on
 * every uncached request — ~1,500 signed API calls against a key that
 * rate-limits ~10% of calls (see lib/aliexpress.ts), minutes of runtime, and
 * an error response cached as "no products". The feed is now generated from
 * this table, which the daily trend-snapshot cron fills from products it
 * already fetches. Zero live API calls per feed request.
 *
 * Everything here fails open, matching lib/trend-velocity.ts: with no
 * DATABASE_URL, or on any query error, writers no-op and readers get [] —
 * the feed route then falls back to a bounded live sample.
 */

function db() {
  const url = process.env.DATABASE_URL || process.env.NEON_DATABASE_URL;
  if (!url) return null;
  try {
    // Required lazily so builds and local runs without the dep configured
    // don't pay for it, matching lib/newsletter.ts.
    const { neon } = require('@neondatabase/serverless');
    return neon(url);
  } catch {
    return null;
  }
}

let ensured = false;
/**
 * Exported because lib/picks.ts reads this table with its own connection and
 * needs the `rating` column to exist. Schema stays owned here rather than being
 * duplicated at the reader.
 */
export async function ensureFeedProductsTable(sql: any): Promise<boolean> {
  return ensureTable(sql);
}

async function ensureTable(sql: any): Promise<boolean> {
  if (ensured) return true;
  try {
    await sql`
      CREATE TABLE IF NOT EXISTS feed_products (
        product_id      TEXT NOT NULL,
        region          TEXT NOT NULL,
        title           TEXT NOT NULL,
        price           NUMERIC(12,2) NOT NULL,
        currency        TEXT NOT NULL DEFAULT 'ILS',
        image_url       TEXT NOT NULL DEFAULT '',
        brand           TEXT NOT NULL DEFAULT '',
        product_type    TEXT NOT NULL DEFAULT '',
        google_category TEXT NOT NULL DEFAULT '',
        volume          BIGINT NOT NULL DEFAULT 0,
        updated_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
        PRIMARY KEY (product_id, region)
      )`;
    // Added after the table shipped, so it is a separate statement rather than a
    // column in the CREATE. lib/picks.ts quality-gates on it; existing rows keep
    // 0, which reads as "unknown" and passes the gate rather than being culled.
    await sql`ALTER TABLE feed_products ADD COLUMN IF NOT EXISTS rating NUMERIC(5,2) NOT NULL DEFAULT 0`;
    await sql`ALTER TABLE feed_products ADD COLUMN IF NOT EXISTS video_url TEXT NOT NULL DEFAULT ''`;
    ensured = true;
    return true;
  } catch (e) {
    console.warn('feed_products ensureTable failed', String(e).slice(0, 300));
    return false;
  }
}

/**
 * Upsert the products a sweep just saw. Items without a title, a positive
 * price or an image are dropped here too, so the store never holds a row
 * the feed would have to filter out anyway.
 */
export async function recordFeedProducts(region: string, items: GmcFeedItem[]): Promise<number> {
  const sql = db();
  if (!sql) return 0;
  if (!(await ensureTable(sql))) return 0;

  const rows = items.filter((p) => p.id && p.title && p.price > 0 && p.imageUrl);
  if (!rows.length) return 0;

  try {
    await sql`
      INSERT INTO feed_products (product_id, region, title, price, currency, image_url, brand, product_type, google_category, volume, rating, video_url)
      SELECT id, ${region}, t, pr, cur, img, br, pt, gc, vol, rt, vid
      FROM UNNEST(
        ${rows.map((p) => p.id)}::text[],
        ${rows.map((p) => p.title.slice(0, 500))}::text[],
        ${rows.map((p) => String(p.price))}::numeric[],
        ${rows.map((p) => p.currency || '')}::text[],
        ${rows.map((p) => p.imageUrl)}::text[],
        ${rows.map((p) => (p.brand || '').slice(0, 200))}::text[],
        ${rows.map((p) => (p.productType || '').slice(0, 200))}::text[],
        ${rows.map((p) => p.googleCategory || '')}::text[],
        ${rows.map((p) => String(p.volume ?? 0))}::bigint[],
        ${rows.map((p) => String(p.rating ?? 0))}::numeric[],
        ${rows.map((p) => p.videoUrl || '')}::text[]
      ) AS t(id, t, pr, cur, img, br, pt, gc, vol, rt, vid)
      ON CONFLICT (product_id, region)
      DO UPDATE SET
        title           = EXCLUDED.title,
        price           = EXCLUDED.price,
        currency        = EXCLUDED.currency,
        image_url       = EXCLUDED.image_url,
        brand           = EXCLUDED.brand,
        product_type    = EXCLUDED.product_type,
        google_category = EXCLUDED.google_category,
        volume          = EXCLUDED.volume,
        rating          = EXCLUDED.rating,
        video_url       = COALESCE(NULLIF(EXCLUDED.video_url, ''), feed_products.video_url),
        updated_at      = now()`;
    return rows.length;
  } catch (e) {
    console.warn('recordFeedProducts failed', region, String(e).slice(0, 300));
    return 0;
  }
}

/**
 * Products for one region, best sellers first. `limit` keeps the XML under
 * GMC's file-size guidance even if the store grows past what a feed needs.
 */
export async function getFeedProducts(region: string, limit = 500): Promise<GmcFeedItem[]> {
  const sql = db();
  if (!sql) return [];
  if (!(await ensureTable(sql))) return [];

  try {
    const rows: Array<Record<string, any>> = await sql`
      SELECT product_id, title, price, currency, image_url, brand, product_type, google_category, volume
      FROM feed_products
      WHERE region = ${region}
      ORDER BY volume DESC, updated_at DESC
      LIMIT ${limit}`;
    const items = rows.map((r) => ({
      id: r.product_id,
      title: r.title,
      description: r.title,
      price: Number(r.price),
      currency: r.currency,
      imageUrl: r.image_url,
      brand: r.brand,
      productType: r.product_type,
      googleCategory: r.google_category,
      volume: Number(r.volume || 0),
    }));
    // The il feed should show the same natural Hebrew titles as the site, not
    // the API's literal translations (lib/hebrew-titles.ts).
    if (region === 'il' && items.length) {
      const overrides = await getHebrewTitles(items.map((i) => String(i.id)));
      for (const item of items) {
        const title = overrides.get(String(item.id));
        if (title) {
          item.title = title;
          item.description = title;
        }
      }
    }
    return items;
  } catch {
    return [];
  }
}

/**
 * One stored product for one region, or null. The PDP's second source: when
 * the live by-id call flakes (~10% of calls, see lib/aliexpress.ts), a product
 * the daily sweep saw in the last two weeks still renders instead of a bare
 * 404. Only rows refreshed within `maxAgeDays` count, so a product that left
 * AliExpress stops resolving here about as soon as the feed prunes it.
 */
export async function getFeedProduct(
  productId: string,
  region: string,
  maxAgeDays = 14
): Promise<(GmcFeedItem & { rating: number }) | null> {
  const sql = db();
  if (!sql || !productId) return null;
  if (!(await ensureTable(sql))) return null;
  try {
    const rows: Array<Record<string, any>> = await sql`
      SELECT product_id, title, price, currency, image_url, brand, product_type, google_category, volume, rating
      FROM feed_products
      WHERE product_id = ${productId}
        AND region = ${region}
        AND updated_at > now() - make_interval(days => ${maxAgeDays})
      LIMIT 1`;
    const r = rows[0];
    if (!r) return null;
    let title = String(r.title);
    if (region === 'il') {
      const overrides = await getHebrewTitles([String(r.product_id)]);
      title = overrides.get(String(r.product_id)) || title;
    }
    return {
      id: String(r.product_id),
      title,
      description: title,
      price: Number(r.price),
      currency: r.currency,
      imageUrl: r.image_url,
      brand: r.brand,
      productType: r.product_type,
      googleCategory: r.google_category,
      volume: Number(r.volume || 0),
      rating: Number(r.rating || 0),
    };
  } catch {
    return null;
  }
}

const CATALOGUE_MS = 10 * 60 * 1000;
const catalogues = new Map<string, { at: number; rows: Promise<CatalogueRow[]> }>();

/**
 * A region's product pages (the feed plus stored copies) for lib/recommend.ts, kept per instance for ten minutes.
 * The query keeps running past the cap so a slow first read still fills the cache.
 */
export function getRecommendationCatalogue(region: string, capMs = 800, sql: any = db()): Promise<CatalogueRow[]> {
  if (!sql || !isValidRegion(region)) return Promise.resolve([]);
  const hit = catalogues.get(region);
  if (!hit || Date.now() - hit.at > CATALOGUE_MS) {
    const toRow = (r: Record<string, any>): CatalogueRow => ({
      product_id: String(r.product_id),
      title: String(r.title || ''),
      price: Number(r.price) || 0,
      currency: String(r.currency || ''),
      image_url: String(r.image_url || ''),
      product_type: String(r.product_type || ''),
      category_path: String(r.category_path || ''),
      volume: Number(r.volume) || 0,
      rating: Number(r.rating) || 0,
      updated_at: new Date(r.updated_at).toISOString(),
    });
    const rows: Promise<CatalogueRow[]> = Promise.resolve()
      .then(() =>
        Promise.all([
          sql`
            SELECT product_id, title, price, currency, image_url, product_type, volume, rating, updated_at
            FROM feed_products
            WHERE region = ${region}
              AND updated_at > now() - interval '14 days'`,
          sql`
            SELECT product_id, body->>'title' AS title, body->>'price' AS price, body->>'currency' AS currency,
                   body->>'imageUrl' AS image_url, body->>'categoryPath' AS category_path,
                   body->>'volume' AS volume, body->>'rating' AS rating, saved_at AS updated_at
            FROM product_copies
            WHERE region = ${region}
              AND saved_at > now() - make_interval(days => ${COPY_MAX_AGE_DAYS})`,
        ])
      )
      .then(([feed, copies]: Array<Array<Record<string, any>>>) =>
        mergeCatalogue(feed.map(toRow), copies.map(toRow).filter((r) => r.title))
      )
      .catch((e: unknown) => {
        console.warn('recommendation catalogue read failed', region, String(e).slice(0, 300));
        catalogues.delete(region);
        return [];
      });
    catalogues.set(region, { at: Date.now(), rows });
  }
  let timer: ReturnType<typeof setTimeout> | undefined;
  return Promise.race([
    catalogues.get(region)!.rows,
    new Promise<CatalogueRow[]>((resolve) => {
      timer = setTimeout(() => {
        console.warn('recommendation catalogue read over cap', region, capMs);
        resolve([]);
      }, capMs);
    }),
  ]).finally(() => clearTimeout(timer));
}

export interface CataloguePage { region: string; productId: string; imageUrl: string; seenOn: string }

/** Every product a sweep saw recently, in every region: the pages the sitemap can promise will resolve. */
export async function listCataloguePages(maxAgeDays = 14, limit = 20000, sql: any = db()): Promise<CataloguePage[]> {
  if (!sql || !(await ensureTable(sql))) return [];
  try {
    const rows: Array<Record<string, any>> = await sql`
      SELECT product_id, region, image_url, updated_at
      FROM feed_products
      WHERE updated_at > now() - make_interval(days => ${maxAgeDays})
      ORDER BY volume DESC
      LIMIT ${limit}`;
    return rows.map((r) => ({
      region: String(r.region),
      productId: String(r.product_id),
      imageUrl: String(r.image_url || ''),
      seenOn: new Date(r.updated_at).toISOString().slice(0, 10),
    }));
  } catch (e) {
    console.warn('listCataloguePages failed', String(e).slice(0, 300));
    return [];
  }
}

/**
 * Drop rows no sweep has re-seen recently. A product that disappears from
 * AliExpress would otherwise stay in the feed forever, and GMC disapproves
 * items whose landing page 404s.
 */
export async function pruneFeedProducts(region: string, keepDays = 14): Promise<void> {
  const sql = db();
  if (!sql) return;
  if (!(await ensureTable(sql))) return;
  try {
    await sql`
      DELETE FROM feed_products
      WHERE region = ${region}
        AND updated_at < now() - (${keepDays}::text || ' days')::interval`;
  } catch { /* pruning is housekeeping; never fail the cron over it */ }
}
