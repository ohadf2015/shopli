import type { NextApiRequest, NextApiResponse } from 'next';
import { sweepRoute } from '../../../lib/ali-limiter';
import { authorized } from '../../../lib/admin-auth';
import { getProductsByIds, searchAliExpress, type SearchProduct } from '../../../lib/aliexpress';
import { chooseNeighbours, neighbourQuery, NEIGHBOUR_WINDOW_DAYS, topClickedSources, type ClickedSource } from '../../../lib/catalogue-seeds';
import { ensureClicksTable } from '../../../lib/click-log';
import { ensureCopiesTable, saveProductCopy } from '../../../lib/product-copy';
import { watchProduct } from '../../../lib/trend-velocity';
import { cronRoute } from '../../../lib/cron-lease';

const DEADLINE_MS = 240_000;

/**
 * Adds listings like the product pages visitors clicked through to AliExpress in
 * the last two weeks (lib/catalogue-seeds.ts, neighbour seeds): a saved page copy
 * and a daily price reading, tagged 'neighbour'. `?dry=1` lists them without saving.
 */
async function handler(req: NextApiRequest, res: NextApiResponse) {
  const secret = process.env.CRON_SECRET;
  const cron = !!secret && req.headers.authorization === `Bearer ${secret}`;
  if (!cron && !authorized(req)) return res.status(401).json({ error: 'unauthorized' });
  const url = process.env.DATABASE_URL || process.env.NEON_DATABASE_URL;
  if (!url) return res.status(503).json({ error: 'DATABASE_URL not configured' });
  const sql = require('@neondatabase/serverless').neon(url);
  const dry = req.query.dry === '1';
  const started = Date.now();

  await ensureClicksTable(sql);
  await ensureCopiesTable(sql);
  // Clicks on product pages only: offsite clicks carry no page, and the self-test is not a visitor.
  const rows: Array<{ region: string; product_id: string; clicks: string | number; title: string | null }> = await sql`
    SELECT substring(c.path from '^/([a-z]{2})/product/') AS region, c.product_id, count(*) AS clicks,
           max(coalesce(p.body->>'originalTitle', p.body->>'title')) AS title
    FROM affiliate_clicks c
    JOIN product_copies p ON p.product_id = c.product_id AND p.region = substring(c.path from '^/([a-z]{2})/product/')
    WHERE c.clicked_at > now() - make_interval(days => ${NEIGHBOUR_WINDOW_DAYS})
      AND c.path ~ '^/[a-z]{2}/product/'
      AND c.placement IS DISTINCT FROM 'selftest'
    GROUP BY 1, 2`;
  const sources = topClickedSources(
    rows.map((r): ClickedSource => ({ region: r.region, id: r.product_id, title: r.title || '', clicks: Number(r.clicks) || 0 }))
  );

  const out: Record<string, { sources: number; searched: number; failed: number; chosen: number; saved: number; titles?: string[] }> = {};
  for (const [region, list] of sources) {
    if (Date.now() - started > DEADLINE_MS) break;
    const held: Array<{ product_id: string }> = await sql`SELECT product_id FROM watched_products WHERE region = ${region}`;
    const heldIds = new Set(held.map((r) => r.product_id));
    const row = { sources: list.length, searched: 0, failed: 0, chosen: 0, saved: 0, ...(dry ? { titles: [] as string[] } : {}) };
    out[region] = row;
    const chosen: SearchProduct[] = [];
    for (const source of list) {
      const q = neighbourQuery(source.title);
      if (!q) continue;
      row.searched++;
      const found = await searchAliExpress(q, region, 30, 'EN', { throwOnFailure: true }).catch(() => {
        row.failed++;
        return [] as SearchProduct[];
      });
      for (const p of chooseNeighbours(found, source, heldIds)) {
        heldIds.add(p.id);
        chosen.push(p);
      }
    }
    row.chosen = chosen.length;
    if (dry) {
      row.titles = chosen.map((p) => p.title);
      continue;
    }
    for (let i = 0; i < chosen.length; i += 4) {
      // The page's own lookup: its language, its price. A listing it cannot find would be a dead page.
      const live = await getProductsByIds(chosen.slice(i, i + 4).map((p) => p.id), region).catch(() => [] as SearchProduct[]);
      for (const p of live) {
        if (!(p.price > 0) || !p.imageUrl) continue;
        if (!(await watchProduct(region, { id: p.id, volume: p.volume, price: p.price }, 'id', 'neighbour'))) continue;
        await saveProductCopy(region, p);
        row.saved++;
      }
    }
  }

  const all = Object.values(out);
  const searched = all.reduce((n, r) => n + r.searched, 0);
  const failed = all.reduce((n, r) => n + r.failed, 0);
  console.log('[CATALOGUE-NEIGHBOURS]', JSON.stringify({ dry, regions: all.length, searched, failed, saved: all.reduce((n, r) => n + r.saved, 0) }));
  // Every search failing is an outage, not a quiet day.
  res.status(searched > 0 && failed === searched ? 502 : 200).json({ dry, regions: out, ms: Date.now() - started });
}

export default cronRoute('catalogue-neighbours', sweepRoute('catalogue-neighbours', handler));
