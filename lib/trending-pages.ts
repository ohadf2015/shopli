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
