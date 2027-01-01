import type { NextApiRequest, NextApiResponse } from 'next';
import { OFFERS_PER_CALL } from '../../../lib/aliexpress';
import { asSweep } from '../../../lib/ali-limiter';
import { sweepPrices } from '../../../lib/price-sweep';
import { authorized } from '../../../lib/admin-auth';
import { batchByRegion, markNotSold, pricesDue, savePrices } from '../../../lib/price-refresh';
import { pruneAsks } from '../../../lib/ask-store';
import { pruneSwept, recordSwept } from '../../../lib/swept-prices';
import { cronRoute } from '../../../lib/cron-lease';
import { ensureWantedTable, pruneWanted } from '../../../lib/wanted-prices';

const DEADLINE_MS = 240_000;
const PER_RUN = 20_000;

/**
 * Keeps the price of every stored product about a day old at most, so a card that recommends it can show one.
 * `?dry=1` asks AliExpress without saving; `limit` caps the products in a run; `before=<ISO time>` re-reads
 * everything not asked about since then, for when stored prices turn out to be wrong rather than old.
 */
async function handler(req: NextApiRequest, res: NextApiResponse) {
  const secret = process.env.CRON_SECRET;
  const cron = !!secret && req.headers.authorization === `Bearer ${secret}`;
  if (!cron && !authorized(req)) return res.status(401).json({ error: 'unauthorized' });
  const before = typeof req.query.before === 'string' ? new Date(req.query.before) : null;
  if (before && Number.isNaN(before.getTime())) return res.status(400).json({ error: 'before must be an ISO time' });
  const url = process.env.DATABASE_URL || process.env.NEON_DATABASE_URL;
  if (!url) return res.status(503).json({ error: 'DATABASE_URL not configured' });
  const { neon } = require('@neondatabase/serverless');
  const sql = neon(url);

  const started = Date.now();
  const dry = req.query.dry === '1';
  await ensureWantedTable(sql);
  const due = await pricesDue(sql, Math.min(PER_RUN, Math.max(1, Number(req.query.limit) || PER_RUN)), before?.toISOString() ?? null);
  const batches = batchByRegion(due, OFFERS_PER_CALL);

  const run = await asSweep('refresh-prices', (sweep) =>
    sweepPrices(batches, sweep, () => Date.now() - started < DEADLINE_MS, async (region, found, missing) => {
      if (dry) return true;
      await savePrices(sql, region, found);
      const recorded = await recordSwept(sql, region, found);
      await markNotSold(sql, region, missing);
      return recorded;
    })
  );
  if (!dry) await Promise.all([pruneSwept(sql), pruneWanted(sql), pruneAsks(sql)]);
  const summary = { dry, due: due.length, batches: batches.length, ...run, ms: Date.now() - started };
  console.warn('refresh-prices', summary);
  res.setHeader('Cache-Control', 'no-store');
  res.status(run.stopped && run.stopped !== 'budget' ? 502 : 200).json(summary);
}

export default cronRoute('refresh-prices', handler);
