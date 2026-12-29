import { dedupePicks } from './ranking';
import { ensureFeedProductsTable } from './feed-store';
import { passesQualityGate } from './quality';
import { ensureSweptTable, mergeHistory, SWEPT_KEEP_DAYS } from './swept-prices';
import { MISPRICED_FROM, MISPRICED_UNTIL, priceDropProof, shownListPrice, type DropProof, type PricePoint } from './verdict';

/**
 * What the Israeli Telegram channel posts: products whose price fell in the last two weeks, over every
 * stored product we price daily. What counts as a drop is the product page's own rule (priceDropProof).
 */

/** The showcase bar of lib/picks.ts. */
const MIN_RATE = 94;

export interface DropCandidate {
  productId: string;
  title: string;
  imageUrl: string;
  currency: string;
  rating: number;
  volume: number;
  category: string;
  /** Daily prices, oldest first. A drop's history ends with today's price. */
  history: PricePoint[];
}

export interface ChannelDrop extends DropCandidate {
  price: number;
  proof: DropProof;
  /** No recorded price was lower. */
  isLowest: boolean;
}

const daysBetween = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 86_400_000);

/** The drop as of `today` at `priceNow`, or null when our own readings don't back one. */
export function channelDrop(c: DropCandidate, priceNow: number, today: string, listPrice?: number | null): ChannelDrop | null {
  const proof = priceDropProof({ priceNow, history: c.history, today, listPrice });
  if (!proof) return null;
  const before = c.history.filter((p) => p.price > 0 && p.day < today);
  const history = [...before, { day: today, price: priceNow, volume: null }];
  return { ...c, history, price: priceNow, proof, isLowest: before.every((p) => p.price >= priceNow) };
}

/** Today's drops the channel has not had, biggest first, each product once however many sellers list it. */
export function rankDrops(candidates: DropCandidate[], sent: Set<string>, today: string): ChannelDrop[] {
  const drops = candidates.flatMap((c) => {
    const last = c.history[c.history.length - 1];
    if (sent.has(c.productId) || !c.title || !c.imageUrl || !last || daysBetween(last.day, today) > 1) return [];
    if (!passesQualityGate(c) || (c.rating > 0 && c.rating < MIN_RATE)) return [];
    const drop = channelDrop(c, last.price, today);
    return drop ? [drop] : [];
  });
  drops.sort((a, b) => b.proof.pct - a.proof.pct || b.volume - a.volume || a.productId.localeCompare(b.productId));
  return dedupePicks(drops, { maxPerCategory: Infinity });
}

/**
 * The drops that still hold at the price AliExpress quotes right now. A product it did not answer for is left out:
 * a post that says "now" needs a price from now. The order count comes with the quote, as on the product page: the
 * stored one can be from AliExpress's search, which counts the same product differently.
 */
export function confirmDrops(drops: ChannelDrop[], live: Map<string, { price: number; originalPrice?: number | null; volume?: number }>, today: string): ChannelDrop[] {
  return drops.flatMap((d) => {
    const offer = live.get(d.productId);
    const held = offer ? channelDrop(d, offer.price, today, shownListPrice(offer)) : null;
    return held ? [{ ...held, volume: offer!.volume ?? 0 }] : [];
  });
}

function db() {
  const url = process.env.DATABASE_URL || process.env.NEON_DATABASE_URL;
  if (!url) return null;
  const { neon } = require('@neondatabase/serverless');
  return neon(url);
}

const points = (raw: unknown): PricePoint[] =>
  (Array.isArray(raw) ? raw : []).map((x: any[]) => ({ day: String(x[0]), price: Number(x[1]), volume: x[2] == null ? null : Number(x[2]) }));

/** Every stored product of the region with its daily prices. Throws when it cannot be read, so an outage is not a day without drops. */
export async function readDropCandidates(region: string, sql: any = db()): Promise<DropCandidate[]> {
  if (!sql) throw new Error('no database for drops');
  if (!(await ensureFeedProductsTable(sql))) throw new Error('product table not reachable');
  await ensureSweptTable(sql);
  const rows: Array<Record<string, any>> = await sql`
    SELECT f.product_id, f.title, f.image_url, f.currency, f.rating, f.volume, f.product_type, s.points AS recorded, w.points AS swept
    FROM feed_products f
    LEFT JOIN (
      SELECT product_id, json_agg(json_build_array(to_char(seen_on, 'YYYY-MM-DD'), price, volume) ORDER BY seen_on) AS points
      FROM product_volume_snapshots
      WHERE region = ${region} AND price > 0 AND seen_on >= CURRENT_DATE - ${SWEPT_KEEP_DAYS}::int
        AND NOT (${region}::text <> 'us' AND seen_on >= ${MISPRICED_FROM}::date AND seen_on < ${MISPRICED_UNTIL}::date)
      GROUP BY product_id
    ) s ON s.product_id = f.product_id
    LEFT JOIN (
      SELECT product_id, json_agg(json_build_array(to_char(seen_on, 'YYYY-MM-DD'), price, NULL) ORDER BY seen_on) AS points
      FROM swept_prices
      WHERE region = ${region} AND price > 0 AND seen_on >= CURRENT_DATE - ${SWEPT_KEEP_DAYS}::int
      GROUP BY product_id
    ) w ON w.product_id = f.product_id
    WHERE f.region = ${region} AND (s.points IS NOT NULL OR w.points IS NOT NULL)`;
  return rows.map((r) => ({
    productId: String(r.product_id),
    title: String(r.title || ''),
    imageUrl: String(r.image_url || ''),
    currency: String(r.currency || ''),
    rating: Number(r.rating || 0),
    volume: Number(r.volume || 0),
    category: String(r.product_type || ''),
    history: mergeHistory(points(r.recorded), points(r.swept)),
  }));
}
