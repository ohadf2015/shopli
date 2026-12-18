import type { NextApiRequest, NextApiResponse } from 'next';
import { authorized } from '../../../lib/admin-auth';
import { getProductsByIds, searchAliExpress, type SearchProduct } from '../../../lib/aliexpress';
import { chooseSeeds, HAIR_QUERIES, SEED_REGIONS } from '../../../lib/catalogue-seeds';
import { saveProductCopy } from '../../../lib/product-copy';
import { watchProduct } from '../../../lib/trend-velocity';

const DEADLINE_MS = 240_000;

/**
 * Adds human hair listings to each region's catalogue (lib/catalogue-seeds.ts):
 * a saved page copy and a daily price reading, tagged 'seed'. `?dry=1` lists
 * them without saving.
 */
export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const secret = process.env.CRON_SECRET;
  const cron = !!secret && req.headers.authorization === `Bearer ${secret}`;
  if (!cron && !authorized(req)) return res.status(401).json({ error: 'unauthorized' });
  const url = process.env.DATABASE_URL || process.env.NEON_DATABASE_URL;
  if (!url) return res.status(503).json({ error: 'DATABASE_URL not configured' });
  const sql = require('@neondatabase/serverless').neon(url);
  const dry = req.query.dry === '1';
  const started = Date.now();
  const out: Record<string, { found: number; failed: number; chosen: number; saved: number; titles?: string[] }> = {};

  for (const region of SEED_REGIONS) {
    if (Date.now() - started > DEADLINE_MS) break;
    let failed = 0;
    const found = (
      await Promise.all(
        HAIR_QUERIES.map((q) =>
          searchAliExpress(q, region, 50, 'EN', { throwOnFailure: true }).catch(() => {
            failed++;
            return [] as SearchProduct[];
          })
        )
      )
    ).flat();
    const held: Array<{ product_id: string }> = await sql`SELECT product_id FROM watched_products WHERE region = ${region}`;
    const chosen = chooseSeeds(found, new Set(held.map((r) => r.product_id)));
    const row = { found: found.length, failed, chosen: chosen.length, saved: 0, ...(dry ? { titles: chosen.map((p) => p.title) } : {}) };
    out[region] = row;
    if (dry) continue;
    for (let i = 0; i < chosen.length; i += 4) {
      // The page's own lookup: its language, its price. A listing it cannot find would be a dead page.
      const live = await getProductsByIds(chosen.slice(i, i + 4).map((p) => p.id), region).catch(() => [] as SearchProduct[]);
      for (const p of live) {
        if (!(p.price > 0) || !p.imageUrl) continue;
        if (!(await watchProduct(region, { id: p.id, volume: p.volume, price: p.price }, 'id', 'seed'))) continue;
        await saveProductCopy(region, p);
        row.saved++;
      }
    }
  }

  const rows = Object.values(out);
  const searches = rows.length * HAIR_QUERIES.length;
  const failed = rows.reduce((n, r) => n + r.failed, 0);
  console.log('[CATALOGUE-SEEDS]', JSON.stringify({ dry, searches, failed, saved: rows.reduce((n, r) => n + r.saved, 0) }));
  // Every search failing is an outage, not a full catalogue.
  res.status(failed === searches ? 502 : 200).json({ dry, regions: out, ms: Date.now() - started });
}
