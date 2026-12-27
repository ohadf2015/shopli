import type { SearchProduct } from './aliexpress';
import { COPY_MAX_AGE_DAYS, ensureCopiesTable } from './product-copy';
import { WANTED } from './wanted-prices';

/** Re-read before PRICE_FRESH_MS (lib/recommend.ts) runs out, with room for a missed run and the page cache. */
export const REPRICE_AFTER_HOURS = 24;
/** A listing AliExpress left out of its answer is asked for again after this long. */
export const RETRY_AFTER_HOURS = 12;
/** A clicked product's price is read again once it is older than this. */
export const CLICKED_AFTER_HOURS = 1;

export interface DueProduct {
  id: string;
  region: string;
}

/**
 * Stored products whose price is getting old: clicked ones first, then the ones visitors opened, then crawlers', then
 * the rest, oldest first. A product with a page copy counts by the copy, since the feed's price can come from a search.
 * With `before`, every product not asked about since that time, however recently its page was saved.
 */
export async function pricesDue(sql: any, limit: number, before: string | null = null): Promise<DueProduct[]> {
  const rows: Array<{ product_id: string; region: string }> = await sql`
    SELECT p.product_id, p.region FROM (
      SELECT product_id, region, GREATEST(saved_at, priced_at) AS read, priced_at AS priced, price_tried_at AS tried
      FROM product_copies WHERE saved_at > now() - make_interval(days => ${COPY_MAX_AGE_DAYS})
      UNION ALL
      SELECT product_id, region, GREATEST(updated_at, priced_at), priced_at, price_tried_at
      FROM feed_products f WHERE updated_at > now() - make_interval(days => ${COPY_MAX_AGE_DAYS})
        AND NOT EXISTS (
          SELECT 1 FROM product_copies c WHERE c.product_id = f.product_id AND c.region = f.region
            AND c.saved_at > now() - make_interval(days => ${COPY_MAX_AGE_DAYS}))
    ) p
    LEFT JOIN wanted_prices w ON w.product_id = p.product_id AND w.region = p.region AND w.wanted_at > p.read
    WHERE CASE WHEN ${before}::timestamptz IS NULL
      THEN p.read < now() - make_interval(hours => CASE WHEN w.rank = ${WANTED.click} THEN ${CLICKED_AFTER_HOURS}::int ELSE ${REPRICE_AFTER_HOURS}::int END)
       AND (p.tried IS NULL OR p.tried < now() - make_interval(hours => ${RETRY_AFTER_HOURS}))
      ELSE COALESCE(GREATEST(p.priced, p.tried) < ${before}::timestamptz, true) END
    ORDER BY w.rank DESC NULLS LAST, p.read, p.product_id, p.region
    LIMIT ${limit}`;
  return rows.map((r) => ({ id: String(r.product_id), region: r.region }));
}

export function batchByRegion(due: DueProduct[], size: number): Array<{ region: string; ids: string[] }> {
  const open = new Map<string, { region: string; ids: string[] }>();
  const out: Array<{ region: string; ids: string[] }> = [];
  for (const { id, region } of due) {
    let b = open.get(region);
    if (!b || b.ids.length >= size) {
      b = { region, ids: [] };
      open.set(region, b);
      out.push(b);
    }
    b.ids.push(id);
  }
  return out;
}

/** The parts of a stored copy that move with the price; its title, photos and buy link stay as saved. */
export function offerOf(p: SearchProduct) {
  return {
    price: p.price,
    originalPrice: p.originalPrice,
    currency: p.currency,
    discount: p.discount,
    promoCode: p.promoCode ?? null,
    rating: p.rating,
    volume: p.volume,
  };
}

/** Writes the new prices, and the card (see cardOf in lib/product-copy.ts) of a copy saved before cards were kept. */
export async function savePrices(sql: any, region: string, priced: SearchProduct[]): Promise<void> {
  if (!priced.length) return;
  const ids = priced.map((p) => p.id);
  await ensureCopiesTable(sql);
  await sql`
    UPDATE product_copies c SET body = c.body || t.offer::jsonb, priced_at = now(),
      card = COALESCE(c.card, jsonb_strip_nulls(jsonb_build_object(
        'title', c.body->'title', 'originalTitle', c.body->'originalTitle',
        'imageUrl', c.body->'imageUrl', 'categoryPath', c.body->'categoryPath', 'currency', c.body->'currency',
        'price', c.body->'price', 'rating', c.body->'rating', 'volume', c.body->'volume'))) || t.card::jsonb
    FROM UNNEST(
      ${ids}::text[], ${priced.map((p) => JSON.stringify(offerOf(p)))}::text[],
      ${priced.map(({ price, currency, rating, volume }) => JSON.stringify({ price, currency, rating, volume }))}::text[]
    ) AS t(id, offer, card)
    WHERE c.product_id = t.id AND c.region = ${region}`;
  await sql`
    UPDATE feed_products f SET price = t.price, currency = t.currency, rating = t.rating, volume = t.volume, priced_at = now()
    FROM UNNEST(
      ${ids}::text[], ${priced.map((p) => String(p.price))}::numeric[], ${priced.map((p) => p.currency)}::text[],
      ${priced.map((p) => String(p.rating || 0))}::numeric[], ${priced.map((p) => String(p.volume || 0))}::bigint[]
    ) AS t(id, price, currency, rating, volume)
    WHERE f.product_id = t.id AND f.region = ${region}`;
}

/** Marks products AliExpress has no offer for in this region; recommendations leave them out until it has one again. */
export async function markNotSold(sql: any, region: string, ids: string[]): Promise<void> {
  if (!ids.length) return;
  await sql`UPDATE product_copies SET price_tried_at = now() WHERE region = ${region} AND product_id = ANY(${ids}::text[])`;
  await sql`UPDATE feed_products SET price_tried_at = now() WHERE region = ${region} AND product_id = ANY(${ids}::text[])`;
}
