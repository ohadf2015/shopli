import type { NextApiRequest, NextApiResponse } from 'next';
import { ownerOnly } from '../../../lib/admin-session';
import { ALL_REGIONS } from '../../../lib/regions';
import { LEARN_WINDOW_DAYS, categoryKey, learnFromRows, loadStatRows, today, type Posterior } from '../../../lib/discovery-learn';

const TOP = 5;
const round = (n: number, d = 1) => Math.round(n * 10 ** d) / 10 ** d;
const view = (p: Posterior, title?: string) => ({
  key: p.key,
  ...(title ? { title } : {}),
  impressions: round(p.impressions),
  clicks: round(p.clicks),
  ctr: round(p.ctr * 100, 2),
  boost: round(p.boost, 3),
});
const ends = <T extends { boost: number }>(xs: T[]) => {
  const sorted = [...xs].sort((a, b) => b.boost - a.boost);
  return { boosted: sorted.filter((x) => x.boost > 1).slice(0, TOP), penalized: sorted.filter((x) => x.boost < 1).reverse().slice(0, TOP) };
};

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  res.setHeader('Cache-Control', 'private, no-store');
  if (!process.env.ADMIN_TOKEN) return res.status(503).json({ error: 'ADMIN_TOKEN not configured' });
  if (!(await ownerOnly(req))) return res.status(401).json({ error: 'Unauthorized' });
  const url = process.env.DATABASE_URL || process.env.NEON_DATABASE_URL;
  if (!url) return res.status(503).json({ error: 'DATABASE_URL not configured' });
  try {
    const { neon } = require('@neondatabase/serverless');
    const sql = neon(url);
    const breakdown: Array<Record<string, any>> = await sql`
      SELECT region, dim, key, SUM(impressions)::int AS impressions, SUM(clicks)::int AS clicks
      FROM discovery_stats
      WHERE day > CURRENT_DATE - ${LEARN_WINDOW_DAYS}::int AND dim IN ('device', 'price_band', 'discount_band')
      GROUP BY region, dim, key
      UNION ALL
      SELECT region, 'country' AS dim, country AS key, SUM(impressions)::int, SUM(clicks)::int
      FROM discovery_stats
      WHERE day > CURRENT_DATE - ${LEARN_WINDOW_DAYS}::int AND dim = 'product'
      GROUP BY region, country`;
    const regions = await Promise.all(
      ALL_REGIONS.map(async ({ code }) => {
        const rows = await loadStatRows(sql, code);
        const ids = rows.filter((r) => r.dim === 'product').map((r) => r.key);
        const meta: Array<Record<string, any>> = ids.length
          ? await sql`SELECT product_id, title, product_type FROM feed_products WHERE region = ${code} AND product_id = ANY(${ids}::text[])`
          : [];
        const title = new Map(meta.map((m) => [String(m.product_id), String(m.title)]));
        const learned = learnFromRows(rows, code, today(), new Map(meta.map((m) => [String(m.product_id), categoryKey(String(m.product_type))])));
        return {
          region: code,
          baseline: learned ? { ...learned.baseline, ctr: round(learned.baseline.ctr * 100, 2) } : null,
          categories: ends([...(learned?.categories.values() ?? [])].map((p) => view(p))),
          products: ends([...(learned?.products.values() ?? [])].map((p) => view(p, title.get(p.key)))),
          breakdown: breakdown.filter((b) => b.region === code).map((b) => ({ dim: b.dim, key: b.key, impressions: b.impressions, clicks: b.clicks })),
        };
      })
    );
    return res.status(200).json({ windowDays: LEARN_WINDOW_DAYS, regions });
  } catch (e: any) {
    if (/discovery_stats" does not exist/.test(String(e?.message))) return res.status(200).json({ windowDays: LEARN_WINDOW_DAYS, regions: [] });
    console.error('[ADMIN-LEARNING]', e?.message || e);
    return res.status(500).json({ error: 'Could not read learning stats.' });
  }
}
