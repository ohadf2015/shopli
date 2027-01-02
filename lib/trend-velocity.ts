import { MISPRICED_FROM, MISPRICED_UNTIL, type PricePoint } from './verdict';
import { ensureSweptTable, mergeHistory, readSwept, recordSwept } from './swept-prices';
import { ttlMemo } from './memo';
import { capped } from './api-cache';
import type { SeedGroup } from './catalogue-seeds';

/**
 * Real sales velocity, from AliExpress order counts we snapshot ourselves.
 *
 * `lib/trending.ts` scores on a VelocityMap of first-party clicks and views.
 * With the traffic this site currently has, that signal is cold and will stay
 * cold, so ranking falls back to lifetime popularity — which is why the same
 * products sit at the top week after week.
 *
 * AliExpress reports `volume`, a lifetime order count. Snapshot it daily and
 * the difference between snapshots is units sold per day, which is genuine
 * momentum and does not depend on our own traffic at all.
 *
 * Everything here fails open: with no DATABASE_URL, or on any query error,
 * callers get an empty map and ranking behaves exactly as it did before.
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
async function ensureTable(sql: any): Promise<boolean> {
  if (ensured) return true;
  try {
    await sql`
      CREATE TABLE IF NOT EXISTS product_volume_snapshots (
        product_id TEXT NOT NULL,
        region     TEXT NOT NULL,
        volume     BIGINT NOT NULL,
        seen_on    DATE NOT NULL DEFAULT CURRENT_DATE,
        PRIMARY KEY (product_id, region, seen_on)
      )`;
    // Added after the table shipped, so it is a separate statement rather than
    // a column in the CREATE — existing rows keep a NULL price, which reads
    // correctly as "no reading that day".
    await sql`ALTER TABLE product_volume_snapshots ADD COLUMN IF NOT EXISTS price NUMERIC(12,2)`;
    // 'search' or 'id': the two APIs report different order counts for one listing, so a day's search reading never replaces a by-id one.
    await sql`ALTER TABLE product_volume_snapshots ADD COLUMN IF NOT EXISTS src TEXT`;
    ensured = true;
    return true;
  } catch (e) {
    console.warn('product_volume_snapshots ensureTable failed', String(e).slice(0, 300));
    return false;
  }
}

/**
 * Record today's order count for each product. Idempotent per day — running
 * it twice overwrites rather than double-counting.
 */
export async function recordVolumes(
  region: string,
  products: Array<{ id?: string; volume?: number; price?: number }>,
  src: 'search' | 'id' = 'search'
): Promise<number> {
  const sql = db();
  if (!sql) return 0;
  if (!(await ensureTable(sql))) return 0;

  const rows = products.filter((p) => p.id && typeof p.volume === 'number' && p.volume > 0);
  if (!rows.length) return 0;

  // One multi-row statement, not one round trip per product: a full sweep is
  // ~1,700 products across the regions, and sequential inserts took the cron
  // past Vercel's function limit.
  try {
    const ids = rows.map((p) => p.id as string);
    const volumes = rows.map((p) => String(p.volume));
    // Price rides along in the same statement. AliExpress "discounts" are quoted
    // against a list price the seller sets and can move at will, so the only way
    // to answer "is this actually cheap?" is our own record of what it cost on
    // previous days. Nothing reads this yet — it needs two readings to say
    // anything — but a day not collected is a day that cannot be backfilled.
    const prices = rows.map((p) => (typeof p.price === 'number' && p.price > 0 ? String(p.price) : null));
    await sql`
      INSERT INTO product_volume_snapshots (product_id, region, volume, price, src)
      SELECT id, ${region}, vol, pr, ${src}
      FROM UNNEST(${ids}::text[], ${volumes}::bigint[], ${prices}::numeric[]) AS t(id, vol, pr)
      ON CONFLICT (product_id, region, seen_on)
      DO UPDATE SET volume = EXCLUDED.volume, price = COALESCE(EXCLUDED.price, product_volume_snapshots.price), src = EXCLUDED.src
      WHERE product_volume_snapshots.src IS DISTINCT FROM 'id' OR EXCLUDED.src = 'id'`;
    return rows.length;
  } catch (e) {
    console.warn('recordVolumes failed', region, String(e).slice(0, 300));
    return 0;
  }
}

/**
 * One product's daily price and order count, oldest first, for the PDP verdict
 * (lib/verdict.ts). Fails open to [] like everything else here: no history
 * means the page says "new to our tracking", never that it errors.
 */
const histories = ttlMemo<PricePoint[]>();

export async function getPriceHistory(productId: string, region: string, windowDays = 60): Promise<PricePoint[]> {
  return (await readPriceHistory(productId, region, windowDays)) ?? [];
}

/** The same record, with null when it could not be read, for callers that must not call an outage "no history". */
export async function readPriceHistory(
  productId: string,
  region: string,
  windowDays = 60
): Promise<PricePoint[] | null> {
  const memoKey = `${productId}|${region}|${windowDays}`;
  const held = histories.get(memoKey);
  if (held) return held;
  const sql = db();
  if (!productId) return [];
  if (!sql || !(await ensureTable(sql))) return null;
  try {
    const sweptRead = capped(readSwept(sql, productId, region, windowDays), [], 800);
    const rows: Array<{ seen_on: string | Date; price: string | number | null; volume: string | number }> = await sql`
      SELECT seen_on, price, volume
      FROM product_volume_snapshots
      WHERE product_id = ${productId}
        AND region = ${region}
        AND price IS NOT NULL
        AND seen_on >= CURRENT_DATE - ${windowDays}::int
        AND NOT (${region}::text <> 'us' AND seen_on >= ${MISPRICED_FROM}::date AND seen_on < ${MISPRICED_UNTIL}::date)
      ORDER BY seen_on ASC`;
    const recorded = rows.map((r) => ({
      day: new Date(r.seen_on).toISOString().slice(0, 10),
      price: Number(r.price),
      volume: Number(r.volume),
    }));
    const history = mergeHistory(recorded, await sweptRead);
    histories.set(memoKey, history);
    return history;
  } catch {
    return null;
  }
}

/** The same histories for many products in one read. Null when it cannot be read. */
export async function readPriceHistories(sql: any, ids: string[], region: string, windowDays = 60): Promise<Map<string, PricePoint[]> | null> {
  if (!ids.length) return new Map();
  try {
    await ensureSweptTable(sql);
    const [recorded, swept]: Array<Array<Record<string, any>>> = await Promise.all([
      sql`
        SELECT product_id, to_char(seen_on, 'YYYY-MM-DD') AS day, price, volume
        FROM product_volume_snapshots
        WHERE product_id = ANY(${ids}::text[])
          AND region = ${region}
          AND price IS NOT NULL
          AND seen_on >= CURRENT_DATE - ${windowDays}::int
          AND NOT (${region}::text <> 'us' AND seen_on >= ${MISPRICED_FROM}::date AND seen_on < ${MISPRICED_UNTIL}::date)`,
      sql`
        SELECT product_id, to_char(seen_on, 'YYYY-MM-DD') AS day, price, NULL AS volume
        FROM swept_prices
        WHERE product_id = ANY(${ids}::text[]) AND region = ${region} AND seen_on >= CURRENT_DATE - ${windowDays}::int`,
    ]);
    const byId = (rows: Array<Record<string, any>>) => {
      const out = new Map<string, PricePoint[]>(ids.map((id) => [id, []]));
      for (const r of rows) out.get(String(r.product_id))?.push({ day: String(r.day), price: Number(r.price), volume: r.volume == null ? null : Number(r.volume) });
      return out;
    };
    const daily = byId(recorded);
    const between = byId(swept);
    return new Map(ids.map((id) => [id, mergeHistory(daily.get(id)!, between.get(id)!)]));
  } catch (e) {
    console.warn('price histories read failed', region, String(e).slice(0, 300));
    return null;
  }
}

/** Keeps the price a product page was just rendered with: the sweep skips pages people visit, because their copy is fresh. */
export async function recordVisitPrice(region: string, product: { id: string; price: number }): Promise<void> {
  await recordSwept(db(), region, [product]);
}

/** New products a visitor or agent can add to the daily record per day; past it, checks still answer but nothing new is tracked. */
export const WATCH_NEW_PER_DAY = 300;
/** The same for pages assistants sent visitors to, counted apart so neither crowds out the other. Bounded too: anyone can fake the source tag. */
export const WATCH_LANDED_PER_DAY = 300;
/** Listings /api/cron/catalogue-seeds adds, all regions together. */
export const WATCH_SEEDED_PER_DAY = 140;
/** Listings each seed group adds per day, all regions together. */
export const WATCH_GROUP_PER_DAY = 40;
/** Listings /api/cron/catalogue-neighbours adds (like products visitors clicked), all regions together. */
export const WATCH_NEIGHBOURS_PER_DAY = 160;
/** Listings /api/cron/next-picks adds (opened by an assistant's visitor in another country), all regions together. */
export const WATCH_PICKS_PER_DAY = 140;

/** Who put a product on the daily record: an assistant's visitor, the catalogue seeds (hair, or one of the groups), the neighbour seeds, the next picks, or (null) a search or price check. */
export type WatchVia = 'landing' | 'seed' | `seed-${SeedGroup}` | 'neighbour' | 'pick' | null;
const dailyCap = (via: WatchVia) =>
  via === 'landing' ? WATCH_LANDED_PER_DAY : via === 'seed' ? WATCH_SEEDED_PER_DAY : via === 'neighbour' ? WATCH_NEIGHBOURS_PER_DAY : via === 'pick' ? WATCH_PICKS_PER_DAY : via ? WATCH_GROUP_PER_DAY : WATCH_NEW_PER_DAY;

let watchEnsured = false;
export async function ensureWatchedTable(sql: any): Promise<boolean> {
  if (watchEnsured) return true;
  try {
    await sql`
      CREATE TABLE IF NOT EXISTS watched_products (
        product_id TEXT NOT NULL,
        region     TEXT NOT NULL,
        added_on   DATE NOT NULL DEFAULT CURRENT_DATE,
        checks     INT NOT NULL DEFAULT 1,
        PRIMARY KEY (product_id, region)
      )`;
    // 'landing' when an assistant's visitor added it; tried_on is the last day the sweep asked AliExpress for it.
    await sql`ALTER TABLE watched_products ADD COLUMN IF NOT EXISTS via TEXT, ADD COLUMN IF NOT EXISTS tried_on DATE`;
    watchEnsured = true;
    return true;
  } catch {
    return false;
  }
}

/**
 * A product someone price-checked joins the daily sweep, and today's reading is
 * recorded from the same by-id lookup the product page uses, so it belongs to
 * the same price series.
 */
export async function watchProduct(
  region: string,
  product: { id: string; volume?: number; price?: number },
  src: 'search' | 'id' = 'id',
  via: WatchVia = null
): Promise<boolean> {
  const sql = db();
  if (!sql || !(await ensureWatchedTable(sql))) return false;
  try {
    const rows: Array<{ product_id: string }> = await sql`
      INSERT INTO watched_products (product_id, region, via)
      SELECT ${product.id}, ${region}, ${via}::text
      WHERE EXISTS (SELECT 1 FROM watched_products WHERE product_id = ${product.id} AND region = ${region})
         OR (SELECT count(*) FROM watched_products WHERE added_on = CURRENT_DATE AND via IS NOT DISTINCT FROM ${via}::text) < ${dailyCap(via)}::int
      ON CONFLICT (product_id, region) DO UPDATE SET checks = watched_products.checks + 1
      RETURNING product_id`;
    if (!rows.length) return false;
    await recordVolumes(region, [product], src);
    return true;
  } catch {
    return false;
  }
}

/**
 * Watched products not asked about yet today and without a reading from a visit: pages assistants sent
 * visitors to in the last two weeks first, then the ones tried longest ago, so when the list outgrows a run every product takes its turn.
 */
export async function watchedDueToday(limit: number): Promise<Array<{ id: string; region: string }>> {
  const sql = db();
  if (!sql || !(await ensureWatchedTable(sql)) || !(await ensureTable(sql))) return [];
  try {
    const rows: Array<{ product_id: string; region: string }> = await sql`
      SELECT w.product_id, w.region
      FROM watched_products w
      WHERE w.tried_on IS DISTINCT FROM CURRENT_DATE AND NOT EXISTS (
        SELECT 1 FROM product_volume_snapshots s
        WHERE s.product_id = w.product_id AND s.region = w.region AND s.seen_on = CURRENT_DATE AND s.price IS NOT NULL AND s.src = 'id')
      ORDER BY EXISTS (
        SELECT 1 FROM assistant_landings a
        WHERE a.product_id = w.product_id AND a.region = w.region AND a.landed_on > CURRENT_DATE - 14) DESC,
        w.tried_on ASC NULLS FIRST, w.checks DESC, w.added_on ASC
      LIMIT ${limit}`;
    return rows.map((r) => ({ id: r.product_id, region: r.region }));
  } catch {
    return [];
  }
}

/** Marks products as tried today whether or not AliExpress answered, so ended listings do not hold the front of the queue. */
export async function markSwept(region: string, ids: string[]): Promise<void> {
  const sql = db();
  if (!sql || !ids.length) return;
  await sql`UPDATE watched_products SET tried_on = CURRENT_DATE WHERE region = ${region} AND product_id = ANY(${ids}::text[])`
    .catch((e: unknown) => console.warn('markSwept failed', String(e).slice(0, 200)));
}
