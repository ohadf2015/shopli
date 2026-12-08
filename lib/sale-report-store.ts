/**
 * Database half of the 12.12 report (lib/sale-report.ts holds the pure half).
 * Kept in its own file so only getServerSideProps imports it and the Neon
 * driver never ships to the browser (see lib/weekly-store.ts).
 *
 * Fails open: no database, or any error, gives null and the page shows its
 * "fills in" state rather than numbers.
 */

import { withHebrewTitles } from './hebrew-titles';
import { buildSaleReport, SALE_REPORT, type SaleReport } from './sale-report';
import type { ProductMeta, Reading } from './weekly';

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

export async function loadSaleReport(region: string, today: string): Promise<SaleReport | null> {
  const sql = db();
  if (!sql) return null;
  try {
    // One aggregated row per product: [day, volume, price] in day order.
    const [snapRows, metaRows] = await Promise.all([
      sql`
        SELECT product_id,
               json_agg(json_build_array(to_char(seen_on, 'YYYY-MM-DD'), volume, price) ORDER BY seen_on) AS s
        FROM product_volume_snapshots
        WHERE region = ${region}
          AND seen_on BETWEEN ${SALE_REPORT.baselineFrom}::date AND ${SALE_REPORT.saleTo}::date
        GROUP BY product_id`,
      sql`
        SELECT product_id, title, currency, image_url, rating, product_type
        FROM feed_products
        WHERE region = ${region}`,
    ]);
    const series = new Map<string, Reading[]>();
    for (const r of snapRows as any[]) {
      const arr = Array.isArray(r.s) ? r.s : [];
      series.set(
        String(r.product_id),
        arr.map((x: any[]) => ({ day: String(x[0]), volume: Number(x[1]), price: x[2] == null ? null : Number(x[2]) }))
      );
    }
    const meta = new Map<string, ProductMeta>();
    for (const r of metaRows as any[]) {
      meta.set(String(r.product_id), {
        title: String(r.title || ''),
        currency: String(r.currency || ''),
        imageUrl: String(r.image_url || ''),
        rating: Number(r.rating || 0),
        category: String(r.product_type || ''),
      });
    }
    const named = await withHebrewTitles(region, [...meta].map(([id, m]) => ({ id, ...m })), (m) => m.id);
    return buildSaleReport(region, series, new Map(named.map(({ id, ...m }) => [id, m])), today);
  } catch {
    return null;
  }
}
