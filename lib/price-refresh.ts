import type { SearchProduct } from './aliexpress';
import { COPY_MAX_AGE_DAYS } from './product-copy';

/** Re-read before PRICE_FRESH_MS (lib/recommend.ts) runs out, with room for a missed run and the page cache. */
export const REPRICE_AFTER_HOURS = 24;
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

/** Writes a product's new price; with none, only marks it tried, so it keeps its old price date and waits its turn. */
export async function savePrice(sql: any, { id, region }: DueProduct, answer?: SearchProduct): Promise<boolean> {
  if (!answer || !(answer.price > 0)) {
    await sql`UPDATE product_copies SET price_tried_at = now() WHERE product_id = ${id} AND region = ${region}`;
    await sql`UPDATE feed_products SET price_tried_at = now() WHERE product_id = ${id} AND region = ${region}`;
    return false;
  }
  await sql`
    UPDATE product_copies SET body = body || ${JSON.stringify(offerOf(answer))}::jsonb, priced_at = now()
    WHERE product_id = ${id} AND region = ${region}`;
  await sql`
    UPDATE feed_products SET price = ${answer.price}, currency = ${answer.currency}, rating = ${answer.rating || 0}, volume = ${answer.volume || 0}, priced_at = now()
    WHERE product_id = ${id} AND region = ${region}`;
  return true;
}
