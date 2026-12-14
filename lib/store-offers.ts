import type { FeedOffer } from './store-feed';
import { pickMatch, searchTerms } from './store-match';
import { STORES, storeFeedUrl, type StoreId } from './stores';

/**
 * Offers from other stores' product feeds, refreshed nightly by
 * /api/cron/store-feeds. Product pages read one similar offer from here;
 * /api/go reads an offer's tracked link from here, so the redirect only ever
 * sends shoppers to a link the configured feed gave us.
 *
 * Fails open like lib/feed-store.ts: with no database, or on any error,
 * writers no-op and readers return null.
 */

export interface OtherStoreOffer {
  store: StoreId;
  storeName: string;
  offerId: string;
  title: string;
  price: number;
  currency: string;
  /** Day the feed last listed this price (YYYY-MM-DD). */
  readOn: string;
}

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
export async function ensureStoreOffersTable(sql: any): Promise<boolean> {
  if (ensured) return true;
  try {
    await sql`
      CREATE TABLE IF NOT EXISTS store_offers (
        store      TEXT NOT NULL,
        region     TEXT NOT NULL,
        offer_id   TEXT NOT NULL,
        title      TEXT NOT NULL,
        url        TEXT NOT NULL,
        price      NUMERIC(12,2) NOT NULL,
        currency   TEXT NOT NULL,
        image_url  TEXT NOT NULL DEFAULT '',
        category   TEXT NOT NULL DEFAULT '',
        read_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
        title_tsv  TSVECTOR GENERATED ALWAYS AS (to_tsvector('simple', title)) STORED,
        PRIMARY KEY (store, region, offer_id)
      )`;
    await sql`CREATE INDEX IF NOT EXISTS store_offers_tsv ON store_offers USING GIN (title_tsv)`;
    await sql`CREATE INDEX IF NOT EXISTS store_offers_read ON store_offers (store, region, read_at)`;
    ensured = true;
    return true;
  } catch (e) {
    console.warn('store_offers table not ready', String(e).slice(0, 300));
    return false;
  }
}

/** Upsert one batch; returns how many rows were written. */
export async function saveOffers(store: StoreId, region: string, offers: FeedOffer[], sql: any = db()): Promise<number> {
  if (!sql || !offers.length || !(await ensureStoreOffersTable(sql))) return 0;
  const seen = new Map<string, FeedOffer>();
  for (const o of offers) seen.set(o.offerId, o);
  const rows = [...seen.values()];
  try {
    await sql`
      INSERT INTO store_offers (store, region, offer_id, title, url, price, currency, image_url, category, read_at)
      SELECT ${store}, ${region}, t.offer_id, t.title, t.url, t.price, t.currency, t.image_url, t.category, now()
      FROM unnest(
        ${rows.map((r) => r.offerId)}::text[], ${rows.map((r) => r.title)}::text[], ${rows.map((r) => r.url)}::text[],
        ${rows.map((r) => r.price)}::numeric[], ${rows.map((r) => r.currency)}::text[],
        ${rows.map((r) => r.imageUrl)}::text[], ${rows.map((r) => r.category)}::text[]
      ) AS t(offer_id, title, url, price, currency, image_url, category)
      ON CONFLICT (store, region, offer_id) DO UPDATE SET
        title = EXCLUDED.title, url = EXCLUDED.url, price = EXCLUDED.price, currency = EXCLUDED.currency,
        image_url = EXCLUDED.image_url, category = EXCLUDED.category, read_at = now()`;
    return rows.length;
  } catch (e) {
    console.warn('store offers not saved', store, region, String(e).slice(0, 300));
    return 0;
  }
}

/** Drop offers the feed stopped listing: anything not seen in this import or the two before. */
export async function pruneOffers(store: StoreId, region: string, olderThanDays = 3, sql: any = db()): Promise<void> {
  if (!sql) return;
  try {
    await sql`DELETE FROM store_offers WHERE store = ${store} AND region = ${region} AND read_at < now() - make_interval(days => ${olderThanDays})`;
  } catch (e) {
    console.warn('store offers not pruned', store, region, String(e).slice(0, 300));
  }
}

/** The best similar offer from any store configured in this region, or null. Never throws. */
export async function findOtherStoreOffer(
  source: { title: string; price: number; currency: string },
  region: string,
  stores: StoreId[],
  sql: any = db()
): Promise<OtherStoreOffer | null> {
  const terms = searchTerms(source.title);
  if (!sql || !stores.length || terms.length < 2) return null;
  const query = terms.map((t) => `${t}:*`).join(' | ');
  try {
    const rows: Array<{ store: StoreId; offer_id: string; title: string; price: string; currency: string; read_at: string }> = await sql`
      SELECT store, offer_id, title, price, currency, read_at
      FROM store_offers
      WHERE region = ${region} AND store = ANY(${stores}::text[]) AND currency = ${source.currency}
        AND read_at > now() - interval '3 days'
        AND title_tsv @@ to_tsquery('simple', ${query})
      ORDER BY ts_rank(title_tsv, to_tsquery('simple', ${query})) DESC
      LIMIT 40`;
    const match = pickMatch(
      source,
      rows.map((r) => ({ ...r, offerId: r.offer_id, price: Number(r.price) }))
    );
    if (!match) return null;
    return {
      store: match.store,
      storeName: STORES[match.store].name,
      offerId: match.offerId,
      title: match.title,
      price: match.price,
      currency: match.currency,
      readOn: new Date(match.read_at).toISOString().slice(0, 10),
    };
  } catch (e) {
    console.warn('other store lookup failed', region, String(e).slice(0, 300));
    return null;
  }
}

/** The tracked link for an offer, only while its store is still configured for the region. */
export async function storeOfferLink(store: StoreId, region: string, offerId: string, sql: any = db()): Promise<string | null> {
  if (!sql || !storeFeedUrl(store, region)) return null;
  try {
    const rows: Array<{ url: string }> =
      await sql`SELECT url FROM store_offers WHERE store = ${store} AND region = ${region} AND offer_id = ${offerId} LIMIT 1`;
    const url = rows[0]?.url;
    return url && url.startsWith('https://') ? url : null;
  } catch {
    return null;
  }
}
