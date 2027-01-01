import type { PricePoint } from './verdict';

/** Only the verdict's window is worth keeping. */
export const SWEPT_KEEP_DAYS = 60;

let ensured: Promise<void> | null = null;
/** One attempt shared by the sweep's parallel workers: two CREATEs at once would fail one of them. */
export function ensureSweptTable(sql: any): Promise<void> {
  ensured ??= (async () => {
    await sql`
      CREATE TABLE IF NOT EXISTS swept_prices (
        product_id TEXT NOT NULL,
        region     TEXT NOT NULL,
        seen_on    DATE NOT NULL DEFAULT CURRENT_DATE,
        price      NUMERIC(12,2) NOT NULL,
        PRIMARY KEY (product_id, region, seen_on)
      )`;
    await sql`CREATE INDEX IF NOT EXISTS swept_prices_seen_on_idx ON swept_prices (seen_on)`;
  })().catch((e) => {
    ensured = null;
    throw e;
  });
  return ensured;
}

/**
 * Keeps today's price for listings outside the daily record (product_volume_snapshots). A table of its own because
 * that record also feeds the sales figures, and these prices carry no order count. Never throws: the prices themselves are already saved.
 */
export async function recordSwept(sql: any, region: string, products: Array<{ id: string; price: number }>): Promise<boolean> {
  const rows = [...new Map(products.filter((p) => p.id && p.price > 0).map((p) => [p.id, p])).values()];
  if (!sql || !rows.length) return true;
  try {
    await ensureSweptTable(sql);
    await sql`
      INSERT INTO swept_prices (product_id, region, price)
      SELECT id, ${region}, price FROM UNNEST(${rows.map((p) => p.id)}::text[], ${rows.map((p) => String(p.price))}::numeric[]) AS t(id, price)
      ON CONFLICT (product_id, region, seen_on) DO UPDATE SET price = EXCLUDED.price`;
    return true;
  } catch (e) {
    console.warn('recordSwept failed', region, String(e).slice(0, 300));
    return false;
  }
}

export async function pruneSwept(sql: any): Promise<void> {
  try {
    await ensureSweptTable(sql);
    await sql`DELETE FROM swept_prices WHERE seen_on < CURRENT_DATE - ${SWEPT_KEEP_DAYS}::int`;
  } catch (e) {
    console.warn('pruneSwept failed', String(e).slice(0, 300));
  }
}

/** Swept prices as history points without an order count. Empty on any failure, so the daily record still stands alone. */
export async function readSwept(sql: any, productId: string, region: string, windowDays: number): Promise<PricePoint[]> {
  try {
    const rows: Array<{ seen_on: string | Date; price: string | number }> = await sql`
      SELECT seen_on, price FROM swept_prices
      WHERE product_id = ${productId} AND region = ${region} AND seen_on >= CURRENT_DATE - ${windowDays}::int`;
    return rows.map((r) => ({ day: new Date(r.seen_on).toISOString().slice(0, 10), price: Number(r.price), volume: null }));
  } catch {
    return [];
  }
}

/** One point a day, oldest first; the daily record wins a day both hold. */
export function mergeHistory(recorded: PricePoint[], swept: PricePoint[]): PricePoint[] {
  const days = new Set(recorded.map((p) => p.day));
  return [...recorded, ...swept.filter((p) => !days.has(p.day))].sort((a, b) => a.day.localeCompare(b.day));
}

/** Readings in the daily record alone: what the sitemap rule counts for pages Google is not offered. */
export const recordedReadings = (history: PricePoint[]): number => history.filter((p) => p.volume !== null).length;
