import { medianDailyRate } from './daily-rate';

/** Products whose AliExpress order count is rising fastest, per region, from our own daily snapshots. */
export interface Riser { id: string; region: string; perDay: number }

/** Units sold per day by medianDailyRate over the window, for products read in the last 2 days. */
export async function medianDailyRates(
  sql: any,
  region: string,
  opts: { ids?: string[]; inFeed?: boolean; limit?: number; windowDays?: number } = {}
): Promise<Riser[]> {
  const { ids = null, inFeed = false, limit = 1000, windowDays = 7 } = opts;
  const rows: Array<{ product_id: string; s: Array<[string, number]> }> = await sql`
    SELECT s.product_id, json_agg(json_build_array(to_char(s.seen_on, 'YYYY-MM-DD'), s.volume) ORDER BY s.seen_on) AS s
    FROM product_volume_snapshots s
    WHERE s.region = ${region} AND s.seen_on >= CURRENT_DATE - ${windowDays}::int
      AND (${ids}::text[] IS NULL OR s.product_id = ANY(${ids}::text[]))
      AND (NOT ${inFeed} OR EXISTS (SELECT 1 FROM feed_products f WHERE f.product_id = s.product_id AND f.region = ${region}))
    GROUP BY s.product_id
    HAVING max(s.seen_on) >= CURRENT_DATE - 2`;
  const out: Riser[] = [];
  for (const r of rows) {
    const perDay = medianDailyRate((r.s || []).map(([day, volume]) => ({ day, volume: Number(volume) })));
    if (perDay != null && perDay > 0) out.push({ id: r.product_id, region, perDay });
  }
  return out.sort((a, b) => b.perDay - a.perDay || a.id.localeCompare(b.id)).slice(0, limit);
}

export function fastestRisers(sql: any, region: string, limit = 40): Promise<Riser[]> {
  return medianDailyRates(sql, region, { inFeed: true, limit });
}

export interface ShownRiser { id: string; perDay: number; title: string; imageUrl: string }

/** Replaces a region's list with what the cron just checked live, best first. */
export async function saveRisers(sql: any, region: string, rows: ShownRiser[]): Promise<void> {
  await sql`
    CREATE TABLE IF NOT EXISTS trending_risers (
      region TEXT NOT NULL, product_id TEXT NOT NULL, rank INT NOT NULL, per_day REAL NOT NULL,
      title TEXT NOT NULL, image_url TEXT NOT NULL,
      computed_on DATE NOT NULL DEFAULT CURRENT_DATE, PRIMARY KEY (region, product_id))`;
  await sql`DELETE FROM trending_risers WHERE region = ${region}`;
  if (!rows.length) return;
  await sql`
    INSERT INTO trending_risers (region, product_id, rank, per_day, title, image_url)
    SELECT ${region}, id, rk, pd, t, img
    FROM UNNEST(${rows.map((r) => r.id)}::text[], ${rows.map((_, i) => i + 1)}::int[], ${rows.map((r) => r.perDay)}::real[],
                ${rows.map((r) => r.title)}::text[], ${rows.map((r) => r.imageUrl)}::text[])
      AS u(id, rk, pd, t, img)
    ON CONFLICT (region, product_id) DO NOTHING`;
}

/** Last run's risers for a region; empty when stale, missing or slow, so the page renders without them. */
function db(): any {
  const url = process.env.DATABASE_URL || process.env.NEON_DATABASE_URL;
  return url ? require('@neondatabase/serverless').neon(url) : null;
}

function within<T>(work: Promise<T>, ms: number, fallback: T): Promise<T> {
  return Promise.race([work.catch(() => fallback), new Promise<T>((resolve) => setTimeout(() => resolve(fallback), ms))]);
}

/** Median daily rate per id for a page render; empty when the database is missing or slow. */
export async function ratesFor(region: string, ids: string[]): Promise<Map<string, number>> {
  const sql = db();
  if (!sql || !ids.length) return new Map();
  const rows = await within(medianDailyRates(sql, region, { ids }), 2000, [] as Riser[]);
  return new Map(rows.map((r) => [r.id, r.perDay]));
}

export async function readRisers(region: string, limit = 12): Promise<ShownRiser[]> {
  const sql = db();
  if (!sql) return [];
  const work = (sql`
    SELECT product_id, per_day, title, image_url FROM trending_risers
    WHERE region = ${region} AND computed_on >= CURRENT_DATE - 2
    ORDER BY rank LIMIT ${limit}` as Promise<any[]>)
    .then((rows) => rows.map((r) => ({ id: r.product_id, perDay: Number(r.per_day), title: r.title, imageUrl: r.image_url })));
  return within(work, 1500, [] as ShownRiser[]);
}
