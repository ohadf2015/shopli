/** Products whose AliExpress order count is rising fastest, per region, from our own daily snapshots. */
export interface Riser { id: string; region: string; perDay: number; sold: number; spanDays: number }

export async function fastestRisers(sql: any, region: string, limit = 40, windowDays = 7): Promise<Riser[]> {
  const rows: Array<{ product_id: string; sold: string; span: number }> = await sql`
    WITH ends AS (
      SELECT product_id,
             (array_agg(volume ORDER BY seen_on ASC))[1] AS first_vol,
             (array_agg(volume ORDER BY seen_on DESC))[1] AS last_vol,
             max(seen_on) - min(seen_on) AS span
      FROM product_volume_snapshots
      WHERE region = ${region} AND seen_on >= CURRENT_DATE - ${windowDays}::int
      GROUP BY product_id
      HAVING max(seen_on) - min(seen_on) >= 2 AND max(seen_on) >= CURRENT_DATE - 2
    )
    SELECT e.product_id, (e.last_vol - e.first_vol) AS sold, e.span
    FROM ends e
    JOIN feed_products f ON f.product_id = e.product_id AND f.region = ${region}
    WHERE e.last_vol > e.first_vol
    ORDER BY (e.last_vol - e.first_vol)::float / e.span DESC
    LIMIT ${limit}`;
  return rows.map((r) => ({ id: r.product_id, region, sold: Number(r.sold), spanDays: r.span, perDay: Number(r.sold) / r.span }));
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
export async function readRisers(region: string, limit = 12): Promise<ShownRiser[]> {
  const url = process.env.DATABASE_URL || process.env.NEON_DATABASE_URL;
  if (!url) return [];
  const { neon } = require('@neondatabase/serverless');
  const sql = neon(url);
  const work = (sql`
    SELECT product_id, per_day, title, image_url FROM trending_risers
    WHERE region = ${region} AND computed_on >= CURRENT_DATE - 2
    ORDER BY rank LIMIT ${limit}` as Promise<any[]>)
    .then((rows) => rows.map((r) => ({ id: r.product_id, perDay: Number(r.per_day), title: r.title, imageUrl: r.image_url })))
    .catch(() => [] as ShownRiser[]);
  return Promise.race([work, new Promise<ShownRiser[]>((resolve) => setTimeout(() => resolve([]), 1500))]);
}
