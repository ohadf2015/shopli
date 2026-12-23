import { waitUntil } from '@vercel/functions';
import { callOrigin } from './call-source';
import { ttlMemo } from './memo';

/** Who asked for a product whose stored price is due, least urgent first. The sweep takes the highest first. */
export const WANTED = { crawler: 1, visitor: 2, click: 3 } as const;
export type WantedBy = keyof typeof WANTED;

const KEEP_DAYS = 14;
const markedHere = ttlMemo<number>(10 * 60_000);

/** Set PDP_LIVE_FIRST=1 to ask AliExpress on every product page render again (docs/aliexpress-calls.md). */
export const storedFirst = () => process.env.PDP_LIVE_FIRST !== '1';

function db() {
  const url = process.env.DATABASE_URL || process.env.NEON_DATABASE_URL;
  if (!url) return null;
  return require('@neondatabase/serverless').neon(url);
}

export async function ensureWantedTable(sql: any): Promise<void> {
  await sql`
    CREATE TABLE IF NOT EXISTS wanted_prices (
      product_id TEXT NOT NULL,
      region     TEXT NOT NULL,
      rank       SMALLINT NOT NULL,
      wanted_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
      PRIMARY KEY (product_id, region)
    )`.catch((e: any) => {
    // Two instances creating it at once: the loser gets a duplicate error and the table is there.
    if (!['23505', '42P07'].includes(e?.code)) throw e;
  });
}

/** Writes only when the product was not already wanted this much since its price was last read. */
export async function saveWanted(sql: any, region: string, id: string, rank: number): Promise<void> {
  const write = () => sql`
    WITH read AS (
      SELECT max(GREATEST(saved_at, priced_at)) AS at FROM product_copies WHERE product_id = ${id} AND region = ${region}
    )
    INSERT INTO wanted_prices AS w (product_id, region, rank)
    VALUES (${id}, ${region}, ${rank}::smallint)
    ON CONFLICT (product_id, region) DO UPDATE SET rank = EXCLUDED.rank, wanted_at = now()
    WHERE w.rank < EXCLUDED.rank OR w.wanted_at < (SELECT at FROM read)`;
  await write().catch(async (e: any) => {
    if (e?.code !== '42P01') throw e;
    await ensureWantedTable(sql);
    await write();
  });
}

/** Puts a product at the front of the price sweep, behind the response. */
export function markWanted(region: string, id: string, by: WantedBy, sql: any = db()): void {
  const key = `${region}/${id}`;
  if (!sql || !storedFirst() || (markedHere.get(key) ?? 0) >= WANTED[by]) return;
  markedHere.set(key, WANTED[by]);
  waitUntil(saveWanted(sql, region, id, WANTED[by]).catch((e) => console.warn('wanted price not marked', String(e).slice(0, 200))));
}

/** A view, ranked by who made it. Our own prewarm requests are nobody's demand. */
export function markViewed(region: string, id: string): void {
  const { source, bot } = callOrigin();
  if (source !== 'cron:prewarm') markWanted(region, id, bot ? 'crawler' : 'visitor');
}

export async function pruneWanted(sql: any): Promise<void> {
  await sql`DELETE FROM wanted_prices WHERE wanted_at < now() - make_interval(days => ${KEEP_DAYS})`
    .catch((e: unknown) => console.warn('pruneWanted failed', String(e).slice(0, 200)));
}
