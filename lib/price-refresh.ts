import type { SearchProduct } from './aliexpress';
import { COPY_MAX_AGE_DAYS } from './product-copy';

/** Re-read before PRICE_FRESH_MS (lib/recommend.ts) runs out, with room for a missed run and the page cache. */
export const REPRICE_AFTER_HOURS = 20;
/** A listing AliExpress left out of its answer is asked for again after this long. */
export const RETRY_AFTER_HOURS = 12;

export interface DueProduct {
  id: string;
  region: string;
}

/** Stored products whose price is getting old, oldest first. A product held in both tables counts by its newer price. */
export async function pricesDue(sql: any, limit: number): Promise<DueProduct[]> {
  const rows: Array<{ product_id: string; region: string }> = await sql`
    SELECT product_id, region FROM (
      SELECT product_id, region, GREATEST(updated_at, priced_at) AS priced, price_tried_at AS tried
      FROM feed_products WHERE updated_at > now() - make_interval(days => ${COPY_MAX_AGE_DAYS})
      UNION ALL
      SELECT product_id, region, GREATEST(saved_at, priced_at), price_tried_at
      FROM product_copies WHERE saved_at > now() - make_interval(days => ${COPY_MAX_AGE_DAYS})
    ) p
    GROUP BY product_id, region
    HAVING max(priced) < now() - make_interval(hours => ${REPRICE_AFTER_HOURS})
       AND (max(tried) IS NULL OR max(tried) < now() - make_interval(hours => ${RETRY_AFTER_HOURS}))
    ORDER BY max(priced), product_id, region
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

/** Writes the new prices and marks every asked id as tried; an id AliExpress left out keeps its old price date. */
export async function savePrices(sql: any, region: string, asked: string[], answered: SearchProduct[]): Promise<number> {
  const priced = answered.filter((p) => asked.includes(p.id) && p.price > 0);
  if (priced.length) {
    const ids = priced.map((p) => p.id);
    await sql`
      UPDATE product_copies c SET body = c.body || t.offer::jsonb, priced_at = now()
      FROM UNNEST(${ids}::text[], ${priced.map((p) => JSON.stringify(offerOf(p)))}::text[]) AS t(id, offer)
      WHERE c.product_id = t.id AND c.region = ${region}`;
    await sql`
      UPDATE feed_products f SET price = t.price, currency = t.currency, rating = t.rating, volume = t.volume, priced_at = now()
      FROM UNNEST(
        ${ids}::text[], ${priced.map((p) => String(p.price))}::numeric[], ${priced.map((p) => p.currency)}::text[],
        ${priced.map((p) => String(p.rating || 0))}::numeric[], ${priced.map((p) => String(p.volume || 0))}::bigint[]
      ) AS t(id, price, currency, rating, volume)
      WHERE f.product_id = t.id AND f.region = ${region}`;
  }
  const missed = asked.filter((id) => !priced.some((p) => p.id === id));
  if (missed.length) {
    await sql`UPDATE product_copies SET price_tried_at = now() WHERE region = ${region} AND product_id = ANY(${missed}::text[])`;
    await sql`UPDATE feed_products SET price_tried_at = now() WHERE region = ${region} AND product_id = ANY(${missed}::text[])`;
  }
  return priced.length;
}
