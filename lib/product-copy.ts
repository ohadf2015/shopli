import type { SearchProduct } from './aliexpress';
import { toPublicProduct } from './public-product';
import { isLivePromo } from './promo-code';
import { capped } from './api-cache';
import { ttlMemo } from './memo';
import { PRICE_FRESH_MS } from './recommend';

/** Same age limit as the swept catalogue: a listing that left AliExpress stops resolving about then. */
export const COPY_MAX_AGE_DAYS = 14;
/** A copy still being visited is read again in full after this long, well before it stops counting. */
export const COPY_RENEW_DAYS = 7;
/** A page waits this long for its copy, because the other way to build it is a call to AliExpress. */
const PAGE_READ_MS = 2500;
const CARDS_READ_MS = 1000;
const CARDS_JOIN_MS = 3;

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

/**
 * The fields a list needs from a copy, stored beside it as `card`. A body is about 2 KB kept out of line, so a
 * region's list read from bodies pulled hundreds of MB through the database's memory every hour.
 * Null on rows saved before the column existed, until their next price refresh; readers fall back to the body.
 */
export function cardOf(p: SearchProduct) {
  const { title, originalTitle, price, currency, imageUrl, categoryPath, volume, rating } = p;
  return { title, originalTitle, price, currency, imageUrl, categoryPath, volume, rating };
}

/** Runs a read of `card`; on a database that has no such column yet, adds it and reads again. */
export async function withCards<T>(sql: any, read: () => Promise<T>): Promise<T> {
  return read().catch(async (e: any) => {
    if (e?.code !== '42703') throw e;
    ensured = false;
    await ensureCopiesTable(sql);
    return read();
  });
}

let ensured = false;
export async function ensureCopiesTable(sql: any): Promise<void> {
  if (ensured) return;
  await sql`
    CREATE TABLE IF NOT EXISTS product_copies (
      product_id TEXT NOT NULL,
      region     TEXT NOT NULL,
      body       JSONB NOT NULL,
      saved_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
      priced_at      TIMESTAMPTZ,
      price_tried_at TIMESTAMPTZ,
      card       JSONB,
      PRIMARY KEY (product_id, region)
    )`;
  // Looked up first: ALTER TABLE locks out every reader for a moment even when the column is already there.
  const [column] = await sql`
    SELECT 1 AS there FROM information_schema.columns
    WHERE table_schema = current_schema() AND table_name = 'product_copies' AND column_name = 'card'`;
  if (!column) await sql`ALTER TABLE product_copies ADD COLUMN IF NOT EXISTS card JSONB`;
  await sql`CREATE INDEX IF NOT EXISTS product_copies_region_saved_at ON product_copies (region, saved_at)`;
  ensured = true;
}

// The upsert below only writes a copy older than 12 hours, so one this instance just saved needs no round-trip.
const savedHere = ttlMemo<true>(12 * 3600_000);

/** Keeps the last good live answer, so one empty AliExpress reply does not turn a product into a 404. */
export async function saveProductCopy(region: string, p: SearchProduct, sql: any = db()): Promise<void> {
  if (!sql || !p.id || !p.title || !(p.price > 0)) return;
  if (savedHere.get(`${p.id}|${region}`)) return;
  await capped(
    (async () => {
      await ensureCopiesTable(sql);
      await sql`
        INSERT INTO product_copies (product_id, region, body, card)
        VALUES (${p.id}, ${region}, ${JSON.stringify(p)}::jsonb, ${JSON.stringify(cardOf(p))}::jsonb)
        ON CONFLICT (product_id, region) DO UPDATE SET body = EXCLUDED.body, card = EXCLUDED.card, saved_at = now()
        WHERE product_copies.saved_at < now() - interval '12 hours'`;
      savedHere.set(`${p.id}|${region}`, true);
      if (Math.random() < 0.01) {
        await sql`DELETE FROM product_copies WHERE saved_at < now() - make_interval(days => ${COPY_MAX_AGE_DAYS})`;
      }
    })().catch((e) => console.warn('product copy not saved', String(e).slice(0, 300))),
    undefined,
    2000,
  );
}

/** The saved copy and when its content was read. Null when there is none, or when it could not be read, which is logged. */
export async function readCopy(productId: string, region: string, sql: any = db(), capMs = PAGE_READ_MS): Promise<{ product: SearchProduct; savedAt?: string } | null> {
  if (!sql) return null;
  const read = async (): Promise<any[]> => sql`
    SELECT body, saved_at, GREATEST(saved_at, priced_at) AS priced_at FROM product_copies
    WHERE product_id = ${productId} AND region = ${region}
      AND saved_at > now() - make_interval(days => ${COPY_MAX_AGE_DAYS})
    LIMIT 1`;
  const rows = await capped<any[] | null>(read(), null, capMs);
  if (!rows) console.warn('product copy not read', region, productId);
  const r = rows?.[0];
  if (!r) return null;
  return { product: productOf(r, region), ...(r.saved_at ? { savedAt: iso(r.saved_at) } : {}) };
}

const iso = (at: string | Date) => new Date(at).toISOString();

function productOf(row: { body: SearchProduct; priced_at?: string | Date }, region: string): SearchProduct {
  const p: SearchProduct = { ...row.body, ...(row.priced_at ? { pricedAt: iso(row.priced_at) } : {}) };
  const promoCode = p.promoCode && isLivePromo(p.promoCode.endsAt) ? p.promoCode : null;
  return { ...toPublicProduct(p, region), promoCode };
}

type Copies = Map<string, SearchProduct>;
const openReads = new Map<string, { ids: Set<string>; copies: Promise<Copies> }>();

/**
 * Saved copies whose price a product page shows as current, by id. Empty when they could not be read, so the caller asks AliExpress.
 * A page looks its cards up one by one; the ones that start together share one query.
 */
export async function currentCopies(ids: string[], region: string): Promise<Copies> {
  const sql = db();
  if (!sql || !ids.length) return new Map();
  let open = openReads.get(region);
  if (!open) {
    const joined = new Set<string>();
    const copies = new Promise((resolve) => setTimeout(resolve, CARDS_JOIN_MS)).then(() => {
      openReads.delete(region);
      return readCurrent(sql, [...joined], region);
    });
    open = { ids: joined, copies };
    openReads.set(region, open);
  }
  ids.forEach((id) => open!.ids.add(id));
  const copies = await open.copies;
  return new Map(ids.flatMap((id) => (copies.has(id) ? [[id, copies.get(id)!] as const] : [])));
}

async function readCurrent(sql: any, ids: string[], region: string): Promise<Copies> {
  const read = async (): Promise<any[]> => sql`
    SELECT product_id, body, GREATEST(saved_at, priced_at) AS priced_at FROM product_copies
    WHERE product_id = ANY(${ids}::text[]) AND region = ${region}
      AND saved_at > now() - make_interval(days => ${COPY_MAX_AGE_DAYS})
      AND GREATEST(saved_at, priced_at) > now() - make_interval(secs => ${PRICE_FRESH_MS / 1000})
      AND (price_tried_at IS NULL OR price_tried_at <= GREATEST(saved_at, priced_at))`;
  const rows = await capped(read(), [], CARDS_READ_MS);
  return new Map(rows.map((r) => [String(r.product_id), productOf(r, region)]));
}

/** What a product is called in every region that has a saved copy or a feed row of it. */
export async function storedListings(ids: string[], sql: any = db()): Promise<Array<{ region: string; title: string; category: string }>> {
  if (!sql) return [];
  return sql`
    SELECT region, COALESCE(body->>'originalTitle', body->>'title') AS title, COALESCE(body->>'categoryPath', '') AS category
    FROM product_copies WHERE product_id = ANY(${ids}::text[])
    UNION ALL
    SELECT region, title, product_type FROM feed_products WHERE product_id = ANY(${ids}::text[])`;
}

/** The region's own names for these products, as far as we have them. */
export async function savedTitles(ids: string[], region: string, sql: any = db()): Promise<Map<string, string>> {
  if (!sql) return new Map();
  const read = async (): Promise<any[]> => sql`
    SELECT product_id, body->>'title' AS title FROM product_copies WHERE product_id = ANY(${ids}::text[]) AND region = ${region}`;
  const rows = await capped(read(), [], CARDS_READ_MS);
  return new Map(rows.filter((r) => r.title).map((r) => [String(r.product_id), String(r.title)]));
}

export async function getProductCopy(productId: string, region: string, sql: any = db()): Promise<SearchProduct | null> {
  return (await readCopy(productId, region, sql, 400))?.product ?? null;
}

/** Copies people or crawlers opened this week whose content is a week old, visitors' first. Ended listings are left to expire. */
export async function visitedToRenew(limit: number, sql: any = db()): Promise<Array<{ id: string; region: string }>> {
  if (!sql) return [];
  try {
    const rows = await sql`
      SELECT c.product_id, c.region FROM wanted_prices w
      JOIN product_copies c ON c.product_id = w.product_id AND c.region = w.region
      WHERE w.wanted_at > now() - make_interval(days => ${COPY_RENEW_DAYS})
        AND c.saved_at < now() - make_interval(days => ${COPY_RENEW_DAYS})
        AND (c.price_tried_at IS NULL OR c.price_tried_at < GREATEST(c.saved_at, c.priced_at))
      ORDER BY w.rank DESC, c.saved_at
      LIMIT ${limit}`;
    return rows.map((r: any) => ({ id: r.product_id, region: r.region }));
  } catch (e) {
    console.warn('visited copies not read', String(e).slice(0, 200));
    return [];
  }
}

/** Watched products whose copy is missing or a week old and that nobody asked about today, for the daily refresh. */
export async function watchedWithoutCopy(limit: number, sql: any = db()): Promise<Array<{ id: string; region: string }>> {
  if (!sql) return [];
  try {
    await ensureCopiesTable(sql);
    const rows = await sql`
      SELECT w.product_id, w.region FROM watched_products w
      LEFT JOIN product_copies c ON c.product_id = w.product_id AND c.region = w.region
      WHERE w.tried_on IS DISTINCT FROM CURRENT_DATE AND (c.saved_at IS NULL OR c.saved_at < now() - interval '7 days')
      ORDER BY random()
      LIMIT ${limit}`;
    return rows.map((r: any) => ({ id: r.product_id, region: r.region }));
  } catch {
    return [];
  }
}
