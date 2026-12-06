import { isPromotionLink, type SearchProduct } from './aliexpress';
import { GO_PATH } from './out-link';
import { capped } from './api-cache';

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
      PRIMARY KEY (product_id, region)
    )`;
  await sql`CREATE INDEX IF NOT EXISTS product_copies_region_saved_at ON product_copies (region, saved_at)`;
  ensured = true;
}

/** Keeps the last good live answer, so one empty AliExpress reply does not turn a product into a 404. */
export async function saveProductCopy(region: string, p: SearchProduct, sql: any = db()): Promise<void> {
  if (!sql || !p.id || !p.title || !(p.price > 0)) return;
  await capped(
    (async () => {
      await ensureCopiesTable(sql);
      await sql`
        INSERT INTO product_copies (product_id, region, body)
        VALUES (${p.id}, ${region}, ${JSON.stringify(p)}::jsonb)
        ON CONFLICT (product_id, region) DO UPDATE SET body = EXCLUDED.body, saved_at = now()
        WHERE product_copies.saved_at < now() - interval '12 hours'`;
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
        SELECT body FROM product_copies
        WHERE product_id = ${productId} AND region = ${region}
          AND saved_at > now() - make_interval(days => ${COPY_MAX_AGE_DAYS})
        LIMIT 1`;
      return rows[0]?.body ?? null;
    })(),
    null,
  );
  return p ? { ...p, affiliateLink: trackedBuyLink(p.id, p.affiliateLink) } : null;
}

export interface DemandPage { region: string; productId: string; savedOn: string; imageUrl: string }

/** Product pages someone asked for (a ChatGPT visit, a buy click, a price check) that resolve right now. */
export async function listDemandPages(limit = 2000, sql: any = db()): Promise<DemandPage[]> {
  if (!sql) return [];
  try {
    await ensureCopiesTable(sql);
    const rows = await sql`
      SELECT c.region, c.product_id, c.saved_at, c.body->>'imageUrl' AS image_url
      FROM product_copies c
      JOIN watched_products w ON w.product_id = c.product_id AND w.region = c.region
      WHERE c.saved_at > now() - make_interval(days => ${COPY_MAX_AGE_DAYS})
      ORDER BY w.checks DESC, c.saved_at DESC
      LIMIT ${limit}`;
    return rows.map((r: any) => ({
      region: r.region,
      productId: r.product_id,
      savedOn: new Date(r.saved_at).toISOString().slice(0, 10),
      imageUrl: r.image_url || '',
    }));
  } catch (e) {
    console.warn('demand pages not listed', String(e).slice(0, 300));
    return [];
  }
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
