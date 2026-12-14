import { isPromotionLink, type SearchProduct } from './aliexpress';
import { GO_PATH } from './out-link';
import { isCheckedCode } from './coupons';
import { getRegion } from './regions';
import { capped } from './api-cache';
import { ttlMemo } from './memo';

/** Same age limit as the swept catalogue: a listing that left AliExpress stops resolving about then. */
export const COPY_MAX_AGE_DAYS = 14;

/** A stored product's buy link: the promotion link it was saved with, else one asked for when clicked. */
export const trackedBuyLink = (id: string, link?: string) => (isPromotionLink(link) ? link! : `${GO_PATH}?id=${id}`);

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
      PRIMARY KEY (product_id, region)
    )`;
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
        INSERT INTO product_copies (product_id, region, body)
        VALUES (${p.id}, ${region}, ${JSON.stringify(p)}::jsonb)
        ON CONFLICT (product_id, region) DO UPDATE SET body = EXCLUDED.body, saved_at = now()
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

export async function getProductCopy(productId: string, region: string, sql: any = db()): Promise<SearchProduct | null> {
  if (!sql) return null;
  const p = await capped<SearchProduct | null>(
    (async () => {
      await ensureCopiesTable(sql);
      const rows = await sql`
        SELECT body, GREATEST(saved_at, priced_at) AS priced_at FROM product_copies
        WHERE product_id = ${productId} AND region = ${region}
          AND saved_at > now() - make_interval(days => ${COPY_MAX_AGE_DAYS})
        LIMIT 1`;
      const r = rows[0];
      return r ? { ...r.body, ...(r.priced_at ? { pricedAt: new Date(r.priced_at).toISOString() } : {}) } : null;
    })(),
    null,
  );
  if (!p) return null;
  const promoCode = p.promoCode && isCheckedCode(p.promoCode.code, getRegion(region).defaultShipTo) ? p.promoCode : null;
  return { ...p, promoCode, affiliateLink: trackedBuyLink(p.id, p.affiliateLink) };
}

/** Watched products whose copy is missing or a week old, for the daily refresh. */
export async function watchedWithoutCopy(limit: number, sql: any = db()): Promise<Array<{ id: string; region: string }>> {
  if (!sql) return [];
  try {
    await ensureCopiesTable(sql);
    const rows = await sql`
      SELECT w.product_id, w.region FROM watched_products w
      LEFT JOIN product_copies c ON c.product_id = w.product_id AND c.region = w.region
      WHERE c.saved_at IS NULL OR c.saved_at < now() - interval '7 days'
      ORDER BY random()
      LIMIT ${limit}`;
    return rows.map((r: any) => ({ id: r.product_id, region: r.region }));
  } catch {
    return [];
  }
}
