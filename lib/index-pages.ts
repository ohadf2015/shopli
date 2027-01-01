import { ensureWatchedTable } from './trend-velocity';
import { ensureFeedProductsTable } from './feed-store';
import { ttlMemo } from './memo';
import { ensureSweptTable } from './swept-prices';
import { COPY_MAX_AGE_DAYS, ensureCopiesTable } from './product-copy';
import { PRICE_SERIES_START, SAME_PRICE_BAND } from './verdict';
import {
  GOOGLE_MIN_ORDERS,
  GOOGLE_RULES_SINCE,
  hideProductFromGoogle,
  LISTED_WITHIN_DAYS,
  READINGS_WINDOW_DAYS,
  selectSitemapProducts,
  type Family,
  type IndexRow,
  type RegionReadings,
} from './index-policy';

/**
 * Database reads behind lib/index-policy.ts: the product pages the sitemap lists,
 * and the other listings of the same item that a product page checks before it
 * decides whether to point at a better page.
 *
 * Everything fails open. A read that fails returns nothing, so the sitemap comes
 * out short (the route does not cache that) and a product page keeps its default
 * robots and canonical instead of guessing.
 */

function db() {
  const url = process.env.DATABASE_URL || process.env.NEON_DATABASE_URL;
  if (!url) return null;
  try {
    const { neon } = require('@neondatabase/serverless');
    return neon(url);
  } catch {
    return null;
  }
}

let indexed = false;
/**
 * Lookups by photo and by title run on every uncached product render. Failing to
 * create them only makes those reads slower, never wrong, so errors are ignored.
 * The title key is the same normalisation as normalizeTitle in index-policy.ts.
 */
async function ensureLookupIndexes(sql: any): Promise<void> {
  if (indexed) return;
  indexed = true;
  try {
    await sql`CREATE INDEX IF NOT EXISTS feed_products_region_image ON feed_products (region, image_url)`;
    await sql`CREATE INDEX IF NOT EXISTS feed_products_region_title_key
      ON feed_products (region, (btrim(regexp_replace(lower(title), '[^[:alnum:]]+', ' ', 'g'))))`;
  } catch (e) {
    indexed = false;
    console.warn('feed_products lookup indexes not created', String(e).slice(0, 200));
  }
}

const num = (v: unknown) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};

export interface IndexablePage {
  region: string;
  productId: string;
  imageUrl: string;
  seenOn: string;
  /** Someone asked for this page (a ChatGPT visit, a buy click, a price check). */
  demand: boolean;
  /** Google is told to skip it. */
  hidden: boolean;
}

/**
 * Product pages with real data that are the canonical page of their family, in
 * every region: the only product URLs the sitemap lists. Two sources, the swept
 * catalogue and the pages visitors asked for, both judged by the same rules.
 */
export async function listIndexableProductPages(
  maxAgeDays = LISTED_WITHIN_DAYS,
  limit = 20000,
  sql: any = db()
): Promise<IndexablePage[]> {
  if (!sql || !(await ensureFeedProductsTable(sql))) return [];
  try {
    await ensureCopiesTable(sql);
    await ensureWatchedTable(sql);
    await ensureSweptTable(sql).catch(() => {});
    const [catalogue, demand, askedRows, sweptRows]: Array<Array<Record<string, any>>> = await Promise.all([
      sql`
        SELECT f.product_id, f.region, f.title, f.price, f.rating, f.volume, f.image_url, f.updated_at,
               COALESCE(h.readings, 0)::int AS readings, h.changed_on
        FROM feed_products f
        LEFT JOIN (
          SELECT product_id, region, COUNT(*) AS readings,
                 MAX(seen_on) FILTER (WHERE prev IS NULL OR abs(price - prev) > prev * ${SAME_PRICE_BAND}::float8) AS changed_on
          FROM (
            SELECT product_id, region, seen_on, price,
                   lag(price) OVER (PARTITION BY product_id, region ORDER BY seen_on) AS prev
            FROM product_volume_snapshots
            WHERE price IS NOT NULL
              AND seen_on >= ${PRICE_SERIES_START}::date
              AND seen_on >= CURRENT_DATE - ${READINGS_WINDOW_DAYS}::int
          ) s
          GROUP BY product_id, region
        ) h ON h.product_id = f.product_id AND h.region = f.region
        WHERE f.updated_at > now() - make_interval(days => ${maxAgeDays})
        ORDER BY f.volume DESC
        LIMIT ${limit}`,
      sql`
        SELECT c.product_id, c.region, c.saved_at, COALESCE(h.readings, 0)::int AS readings, h.changed_on,
               COALESCE(c.card, jsonb_build_object('title', c.body->'title', 'originalTitle', c.body->'originalTitle', 'price', c.body->'price',
                                  'rating', c.body->'rating', 'volume', c.body->'volume', 'imageUrl', c.body->'imageUrl')) AS body
        FROM product_copies c
        JOIN watched_products w ON w.product_id = c.product_id AND w.region = c.region
        LEFT JOIN (
          SELECT product_id, region, COUNT(*) AS readings,
                 MAX(seen_on) FILTER (WHERE prev IS NULL OR abs(price - prev) > prev * ${SAME_PRICE_BAND}::float8) AS changed_on
          FROM (
            SELECT product_id, region, seen_on, price,
                   lag(price) OVER (PARTITION BY product_id, region ORDER BY seen_on) AS prev
            FROM product_volume_snapshots
            WHERE price IS NOT NULL
              AND seen_on >= ${PRICE_SERIES_START}::date
              AND seen_on >= CURRENT_DATE - ${READINGS_WINDOW_DAYS}::int
          ) s
          GROUP BY product_id, region
        ) h ON h.product_id = c.product_id AND h.region = c.region
        WHERE c.saved_at > now() - make_interval(days => ${COPY_MAX_AGE_DAYS})
        ORDER BY w.checks DESC, c.saved_at DESC
        LIMIT ${limit}`,
      sql`SELECT product_id, SUM(checks)::int AS asked FROM watched_products GROUP BY product_id`,
      // Best sellers outside the daily record still have a price a day from the sweeps.
      sql`
        SELECT s.product_id, s.region, COUNT(*)::int AS swept
        FROM swept_prices s
        JOIN feed_products f ON f.product_id = s.product_id AND f.region = s.region
        WHERE f.volume >= ${GOOGLE_MIN_ORDERS}::int
          AND f.updated_at > now() - make_interval(days => ${maxAgeDays})
          AND s.seen_on >= CURRENT_DATE - ${READINGS_WINDOW_DAYS}::int
          AND NOT EXISTS (
            SELECT 1 FROM product_volume_snapshots d
            WHERE d.product_id = s.product_id AND d.region = s.region AND d.seen_on = s.seen_on AND d.price IS NOT NULL)
        GROUP BY s.product_id, s.region`.catch((e: unknown) => {
        console.warn('swept price days not read', String(e).slice(0, 200));
        return [];
      }),
    ]);

    type Row = IndexRow & { seenOn: string; demand: boolean };
    const rows = new Map<string, Row>();
    for (const r of catalogue) {
      const id = String(r.product_id);
      rows.set(`${r.region}|${id}`, {
        id,
        region: String(r.region),
        title: String(r.title || ''),
        price: num(r.price),
        rating: num(r.rating),
        volume: num(r.volume),
        imageUrl: String(r.image_url || ''),
        readings: num(r.readings),
        seenOn: lastChanged(r.changed_on, r.updated_at),
        demand: false,
      });
    }
    for (const r of demand) {
      const key = `${r.region}|${r.product_id}`;
      const known = rows.get(key);
      if (known) {
        known.demand = true;
        continue;
      }
      const b = r.body || {};
      rows.set(key, {
        id: String(r.product_id),
        region: String(r.region),
        title: String(b.originalTitle || b.title || ''),
        price: num(b.price),
        rating: num(b.rating),
        volume: num(b.volume),
        imageUrl: String(b.imageUrl || ''),
        readings: num(r.readings),
        seenOn: lastChanged(r.changed_on, r.saved_at),
        demand: true,
      });
    }
    const asked = new Map(askedRows.map((r) => [String(r.product_id), num(r.asked)]));
    const regions = new Map<string, RegionReadings[]>();
    const swept = new Map(sweptRows.map((r) => [`${r.region}|${r.product_id}`, num(r.swept)]));
    for (const r of rows.values()) {
      regions.set(r.id, [...(regions.get(r.id) || []), { region: r.region, readings: r.readings + (swept.get(`${r.region}|${r.id}`) ?? 0) }]);
    }
    const hidden = (r: Row) => hideProductFromGoogle(r.region, regions.get(r.id), asked.get(r.id) ?? 0, r.volume);
    return selectSitemapProducts([...rows.values()], (r) => !hidden(r)).map((r) => ({
      region: r.region,
      productId: r.id,
      imageUrl: r.imageUrl,
      seenOn: r.seenOn < GOOGLE_RULES_SINCE ? GOOGLE_RULES_SINCE : r.seenOn,
      demand: r.demand,
      hidden: hidden(r),
    }));
  } catch (e) {
    console.warn('indexable product pages not listed', String(e).slice(0, 300));
    return [];
  }
}

/** The page changes when its price does; the daily refresh alone is not a change worth a new lastmod. */
export const lastChanged = (changedOn: unknown, refreshedAt: unknown): string =>
  new Date((changedOn || refreshedAt) as string).toISOString().slice(0, 10);

const toRow = (r: Record<string, any>): IndexRow => ({
  id: String(r.product_id),
  region: String(r.region),
  title: String(r.title || ''),
  price: num(r.price),
  rating: num(r.rating),
  volume: num(r.volume),
  imageUrl: String(r.image_url || ''),
  readings: num(r.readings),
});

/** Families are expanded at most this many hops; a hop is one shared photo or title. */
export const FAMILY_MAX_HOPS = 6;

/**
 * This product's stored row and every other listing in its near-duplicate
 * family: same region, joined by a shared photo or a shared normalised title,
 * directly or through other listings (up to FAMILY_MAX_HOPS hops). The whole
 * family is returned so the page picks the same canonical one that the sitemap
 * and every sibling pick. Null when the lookup fails, so the page can tell
 * "no twins" from "could not check".
 */
const families = ttlMemo<Family>(undefined, 300);

export async function getFamily(
  productId: string,
  region: string,
  maxAgeDays = LISTED_WITHIN_DAYS,
  sql: any = db()
): Promise<Family | null> {
  const memoKey = `${productId}|${region}|${maxAgeDays}`;
  const held = families.get(memoKey);
  if (held) return held;
  if (!sql || !productId || !(await ensureFeedProductsTable(sql))) return null;
  try {
    await ensureLookupIndexes(sql);
    await ensureWatchedTable(sql);
    await ensureSweptTable(sql).catch(() => {});
    const [rows, regions, askedRows]: Array<Array<Record<string, any>>> = await Promise.all([sql`
      WITH RECURSIVE recent AS (
        SELECT f.product_id, f.region, f.title, f.price, f.rating, f.volume, f.image_url,
               btrim(regexp_replace(lower(f.title), '[^[:alnum:]]+', ' ', 'g')) AS title_key
        FROM feed_products f
        WHERE f.region = ${region}
          AND f.updated_at > now() - make_interval(days => ${maxAgeDays})
      ),
      fam AS (
        SELECT r.*, 0 AS depth FROM recent r WHERE r.product_id = ${productId}
        UNION
        SELECT n.*, fam.depth + 1
        FROM recent n
        JOIN fam ON n.product_id <> fam.product_id
         AND ((fam.image_url <> '' AND n.image_url = fam.image_url)
           OR (fam.title_key <> '' AND n.title_key = fam.title_key))
        WHERE fam.depth < ${FAMILY_MAX_HOPS}
      )
      SELECT f.product_id, f.region, f.title, f.price, f.rating, f.volume, f.image_url,
             (f.product_id = ${productId}) AS is_self,
             (SELECT COUNT(*) FROM product_volume_snapshots s
               WHERE s.product_id = f.product_id AND s.region = f.region AND s.price IS NOT NULL
                 AND s.seen_on >= ${PRICE_SERIES_START}::date
                 AND s.seen_on >= CURRENT_DATE - ${READINGS_WINDOW_DAYS}::int)::int AS readings
      FROM (SELECT DISTINCT product_id, region, title, price, rating, volume, image_url FROM fam) f
      LIMIT 200`,
      sql`
      SELECT region, COUNT(*)::int AS readings
      FROM (
        SELECT region, seen_on FROM product_volume_snapshots
        WHERE product_id = ${productId} AND price IS NOT NULL
          AND seen_on >= ${PRICE_SERIES_START}::date
          AND seen_on >= CURRENT_DATE - ${READINGS_WINDOW_DAYS}::int
        UNION
        SELECT region, seen_on FROM swept_prices
        WHERE product_id = ${productId}
          AND seen_on >= CURRENT_DATE - ${READINGS_WINDOW_DAYS}::int
      ) priced
      GROUP BY region
      HAVING MAX(seen_on) >= CURRENT_DATE - ${maxAgeDays}::int`,
      sql`SELECT COALESCE(SUM(checks), 0)::int AS asked FROM watched_products WHERE product_id = ${productId}`,
    ]);
    const self = rows.find((r) => r.is_self);
    const family = {
      self: self ? toRow(self) : null,
      siblings: rows.filter((r) => !r.is_self).map(toRow),
      regions: regions.map((r) => ({ region: String(r.region), readings: num(r.readings) })),
      asked: num(askedRows[0]?.asked),
    };
    families.set(memoKey, family);
    return family;
  } catch (e) {
    console.warn('product family not read', region, String(e).slice(0, 300));
    return null;
  }
}
