import { waitUntil } from '@vercel/functions';
import { capped } from './api-cache';
import { MIN_READINGS, MISPRICED_FROM, MISPRICED_UNTIL, type PriceTotals } from './verdict';

/**
 * Every product's recorded prices in a region as totals, so a search can say how today's price compares
 * without a database trip per product. The same readings and window as the product page's verdict
 * (readPriceHistory in lib/trend-velocity.ts), added up by the database and kept an hour per instance.
 * Fails open: without them a search shows prices and no comparison.
 */

const WINDOW_DAYS = 60;
const KEEP_MS = 60 * 60_000;
const RETRY_MS = 5 * 60_000;

interface Entry {
  at: number;
  totals: Map<string, PriceTotals> | null;
  pending?: Promise<void>;
}
const held = new Map<string, Entry>();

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

async function read(sql: any, region: string): Promise<Map<string, PriceTotals>> {
  const rows: Array<Record<string, any>> = await sql`
    WITH daily AS (
      SELECT product_id, seen_on, price
      FROM product_volume_snapshots
      WHERE region = ${region}
        AND price > 0
        AND seen_on >= CURRENT_DATE - ${WINDOW_DAYS}::int
        AND NOT (${region}::text <> 'us' AND seen_on >= ${MISPRICED_FROM}::date AND seen_on < ${MISPRICED_UNTIL}::date)
    ), swept AS (
      SELECT w.product_id, w.seen_on, w.price
      FROM swept_prices w
      WHERE w.region = ${region}
        AND w.seen_on >= CURRENT_DATE - ${WINDOW_DAYS}::int
        AND NOT EXISTS (SELECT 1 FROM daily d WHERE d.product_id = w.product_id AND d.seen_on = w.seen_on)
    )
    SELECT product_id, count(*)::int AS readings, max(seen_on) - min(seen_on) AS span_days,
           percentile_cont(0.5) WITHIN GROUP (ORDER BY price) AS median, min(price) AS low, max(price) AS high
    FROM (SELECT * FROM daily UNION ALL SELECT * FROM swept) p
    GROUP BY product_id
    HAVING count(*) >= ${MIN_READINGS}`;
  return new Map(
    rows.map((r) => [
      String(r.product_id),
      { readings: Number(r.readings), spanDays: Number(r.span_days), median: Number(r.median), low: Number(r.low), high: Number(r.high) },
    ])
  );
}

/** null until the first read is done, or when it failed; a slow read goes on behind the answer. */
export async function getPriceTotals(
  region: string,
  { capMs = 400, sql = db(), now = Date.now }: { capMs?: number; sql?: any; now?: () => number } = {}
): Promise<Map<string, PriceTotals> | null> {
  if (!sql) return null;
  let e = held.get(region);
  if (!e) held.set(region, (e = { at: -Infinity, totals: null }));
  const entry = e;
  if (!entry.pending && now() - entry.at >= (entry.totals ? KEEP_MS : RETRY_MS)) {
    entry.pending = read(sql, region)
      .then((totals) => void (entry.totals = totals))
      .catch((err: unknown) => console.warn('price totals read failed', region, String(err).slice(0, 300)))
      .finally(() => {
        entry.at = now();
        entry.pending = undefined;
      });
    waitUntil(entry.pending);
  }
  if (!entry.totals && entry.pending) await capped(entry.pending, undefined, capMs);
  return entry.totals;
}
