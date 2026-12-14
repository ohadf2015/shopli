import { ensureStoreOffersTable } from './store-offers';
import type { StoreHit } from './search-results';
import { buildIndex, foldWords, queryWords, searchIndex, stem } from './search-text';
import { storeName } from './store-copy';
import { storesIn, type StoreId } from './stores';

/**
 * Searches other stores' offers (store_offers). Runs only where a store's feed is
 * configured for the region, so without a feed a search never reaches the database.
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

/** Spelling-tolerant index on offer titles. Called by the nightly import, the table's only writer, never by a search. */
export async function ensureStoreSearch(sql: any = db()): Promise<boolean> {
  if (!sql || !(await ensureStoreOffersTable(sql))) return false;
  try {
    await sql`CREATE EXTENSION IF NOT EXISTS pg_trgm`;
    await sql`CREATE INDEX IF NOT EXISTS store_offers_title_trgm ON store_offers USING GIN (title gin_trgm_ops)`;
    return true;
  } catch (e) {
    console.warn('store search index not ready', String(e).slice(0, 300));
    return false;
  }
}

/** Every word has to be in the title, in any plural; the last one may be half typed. Accents count in the stored words, so both spellings are asked for. */
export function offerQuery(q: string): string {
  const typed = new Map((q.toLowerCase().match(/[\p{L}\p{M}\p{N}]+/gu) || []).map((w): [string, string] => [foldWords(w)[0], w]));
  return queryWords(q)
    .map((w, i, all) => {
      const open = w.length > 3 || i === all.length - 1 ? ':*' : '';
      const root = w.length > 3 ? stem(w) : w;
      const raw = typed.get(w);
      return raw && raw !== w ? `(${root}${open} | ${raw}${open})` : `${root}${open}`;
    })
    .join(' & ');
}

const CANDIDATES = 200;
const DB_LIMIT_MS = 250;

/** Offers matching a search, best first; null when the lookup failed. */
export async function searchStoreOffers(
  q: string,
  region: string,
  currency: string,
  lang: string,
  { limit = 2, stores = storesIn(region), sql = db() }: { limit?: number; stores?: StoreId[]; sql?: any } = {}
): Promise<StoreHit[] | null> {
  const words = queryWords(q);
  if (!stores.length || words.join('').length < 3) return [];
  if (!sql) return null;
  // Both run inside one request with a server-side limit, so an abandoned keystroke does not keep a query running.
  const read = async (match: any): Promise<any[]> =>
    (await sql.transaction([sql`SELECT set_config('statement_timeout', ${String(DB_LIMIT_MS)}, true)`, match], { readOnly: true }))[1];
  // The category rule knows AliExpress's category names, not a store's own.
  const rank = (rows: any[]) => searchIndex(buildIndex(rows.map((r) => ({ ...r, title: String(r.title), category: undefined }))), q, { limit: CANDIDATES }).map((m) => m.doc);
  try {
    let found = rank(
      await read(sql`
        SELECT store, offer_id, title, price, currency, image_url, read_at
        FROM store_offers
        WHERE title_tsv @@ to_tsquery('simple', ${offerQuery(q)})
          AND region = ${region} AND store = ANY(${stores}::text[]) AND currency = ${currency}
          AND read_at > now() - interval '3 days'
        LIMIT ${CANDIDATES}`)
    );
    if (!found.length && words.join('').length > 4) {
      // The spelling index may not exist yet; without it a misspelled search simply finds no offer.
      found = rank(
        await read(sql`
          SELECT store, offer_id, title, price, currency, image_url, read_at
          FROM store_offers
          WHERE ${words.join(' ')} <% title
            AND region = ${region} AND store = ANY(${stores}::text[]) AND currency = ${currency}
            AND read_at > now() - interval '3 days'
          LIMIT ${CANDIDATES}`).catch(() => [])
      );
    }
    const titles = new Set<string>();
    return found
      .filter((r) => !titles.has(r.title) && titles.add(r.title))
      .slice(0, limit)
      .map((r) => ({
        store: r.store,
        storeName: storeName(r.store, lang),
        offerId: r.offer_id,
        title: r.title,
        price: Number(r.price),
        currency: r.currency,
        imageUrl: r.image_url || '',
        readOn: new Date(r.read_at).toISOString().slice(0, 10),
      }));
  } catch (e) {
    console.warn('store search failed', region, String(e).slice(0, 300));
    return null;
  }
}
