import type { NextApiRequest, NextApiResponse } from 'next';
import { currentSweep, sweepRoute } from '../../../lib/ali-limiter';
import { getProductsByIds } from '../../../lib/aliexpress';
import { authorized } from '../../../lib/admin-auth';
import { passesFeaturedGate } from '../../../lib/quality';
import { saveProductCopy } from '../../../lib/product-copy';
import { watchProduct } from '../../../lib/trend-velocity';
import { fastestRisers, saveRisers, ShownRiser } from '../../../lib/trending-pages';
import { ALL_REGIONS } from '../../../lib/regions';
import { cronRoute } from '../../../lib/cron-lease';

const PER_REGION = 40;

/**
 * The products selling fastest right now get a saved copy and a daily reading,
 * which puts each in the sitemap with a tracked buy link and a fresh page.
 * `?dry=1` lists them without saving.
 */
async function handler(req: NextApiRequest, res: NextApiResponse) {
  const secret = process.env.CRON_SECRET;
  const cron = !!secret && req.headers.authorization === `Bearer ${secret}`;
  if (!cron && !authorized(req)) return res.status(401).json({ error: 'unauthorized' });
  const url = process.env.DATABASE_URL || process.env.NEON_DATABASE_URL;
  if (!url) return res.status(503).json({ error: 'DATABASE_URL not configured' });
  const { neon } = require('@neondatabase/serverless');
  const sql = neon(url);
  const dry = req.query.dry === '1';
  const out: Record<string, Array<Record<string, unknown>>> = {};

  await Promise.all(
    ALL_REGIONS.map(async ({ code }) => {
      const risers = await fastestRisers(sql, code, PER_REGION).catch(() => []);
      const kept: Array<Record<string, unknown>> = [];
      const shown: ShownRiser[] = [];
      for (let i = 0; i < risers.length; i += 4) {
        const batch = risers.slice(i, i + 4);
        const live = await getProductsByIds(batch.map((r) => r.id), code).catch(() => []);
        for (const p of live) {
          const r = batch.find((b) => b.id === p.id);
          if (!r || !passesFeaturedGate(p)) continue;
          if (!dry) {
            await saveProductCopy(code, p);
            await watchProduct(code, { id: p.id, volume: p.volume, price: p.price });
          }
          if (r.perDay >= 1) shown.push({ id: p.id, perDay: r.perDay, title: p.title, imageUrl: p.imageUrl });
          kept.push({ id: p.id, title: p.title.slice(0, 70), perDay: Math.round(r.perDay * 10) / 10, rating: p.rating, price: p.price });
        }
      }
      if (!dry && !currentSweep()?.stopped) await saveRisers(sql, code, shown).catch((e) => console.warn('saveRisers', code, String(e).slice(0, 200)));
      out[code] = kept;
    })
  );
  res.status(200).json({ dry, counts: Object.fromEntries(Object.entries(out).map(([k, v]) => [k, v.length])), top: Object.fromEntries(Object.entries(out).map(([k, v]) => [k, v.slice(0, 5)])) });
}

export default cronRoute('trending-pages', sweepRoute('trending-pages', handler));
