import { dedupePicks } from './ranking';
import { ensureFeedProductsTable } from './feed-store';
import { passesQualityGate } from './quality';
import { ensureSweptTable, mergeHistory, SWEPT_KEEP_DAYS } from './swept-prices';
import { DROP_MIN_PCT, median, MISPRICED_FROM, MISPRICED_UNTIL, priceDropProof, SAME_PRICE_BAND, shownListPrice, type DropProof, type PricePoint } from './verdict';

/**
 * What the Israeli Telegram channel posts: products whose price fell in the last two weeks, over every
 * stored product we price daily. It starts from the product page's proof (priceDropProof) and asks for more:
 * the channel picks the biggest drops out of everything, and those are where a mistaken reading ends up.
 */

/** The earlier price has to be this recent. A price that fell long ago and stayed is the price now, not a drop. */
export const DROP_NEWS_DAYS = 14;
/** Fewer recorded days than this don't show what a product usually costs. */
export const CHANNEL_MIN_DAYS = 10;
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

/**
 * The drop as of `today` at `priceNow`, or null when our own readings don't back one. The earlier price has to be
 * what the product usually cost, not a few dear days, and a price it already had before those days is no drop.
 */
export function channelDrop(c: DropCandidate, priceNow: number, today: string): ChannelDrop | null {
  const before = c.history.filter((p) => p.price > 0 && p.day < today);
  if (before.length < CHANNEL_MIN_DAYS) return null;
  const proof = priceDropProof({ priceNow, history: before });
  if (!proof || daysBetween(proof.wasDay, today) > DROP_NEWS_DAYS) return null;
  if (proof.wasPrice > median(before.map((p) => p.price)) * (1 + DROP_MIN_PCT / 100)) return null;
  if (before.some((p) => p.day < proof.wasDay && p.price <= priceNow * (1 + SAME_PRICE_BAND))) return null;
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
 * a post that says "now" needs a price from now. So is one whose earlier price is above the seller's own list
 * price: that reading was most likely of another option of the listing.
 */
export function confirmDrops(drops: ChannelDrop[], live: Map<string, { price: number; originalPrice?: number | null }>, today: string): ChannelDrop[] {
  return drops.flatMap((d) => {
    const offer = live.get(d.productId);
    const held = offer ? channelDrop(d, offer.price, today) : null;
    const list = offer ? shownListPrice(offer) : null;
    return held && !(list && held.proof.wasPrice > list) ? [held] : [];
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
