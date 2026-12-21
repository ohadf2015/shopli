import type { NextApiRequest, NextApiResponse } from 'next';
import { getOffers, OFFERS_PER_CALL } from '../../../lib/aliexpress';
import { authorized } from '../../../lib/admin-auth';
import { batchByRegion, markNotSold, pricesDue, savePrices } from '../../../lib/price-refresh';
import { pruneSwept, recordSwept } from '../../../lib/swept-prices';

const DEADLINE_MS = 240_000;
/** Below the in-flight cap in lib/aliexpress.ts; live page views share the app key. */
const CONCURRENCY = 5;
const PER_RUN = 20_000;
/** This many unanswered calls in a row means AliExpress is refusing us, so the run stops and the next one resumes. */
const MAX_FAILURES = 12;

/**
 * Keeps the price of every stored product about a day old at most, so a card that recommends it can show one.
 * `?dry=1` asks AliExpress without saving; `limit` caps the products in a run; `before=<ISO time>` re-reads
 * everything not asked about since then, for when stored prices turn out to be wrong rather than old.
 */
export default async function handler(req: NextApiRequest, res: NextApiResponse) {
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
  const due = await pricesDue(sql, Math.min(PER_RUN, Math.max(1, Number(req.query.limit) || PER_RUN)), before?.toISOString() ?? null);
  const batches = batchByRegion(due, OFFERS_PER_CALL);

  let next = 0;
  let priced = 0;
  let notSold = 0;
  let unanswered = 0;
  let unrecorded = 0;
  let failuresInARow = 0;
  await Promise.all(
    Array.from({ length: CONCURRENCY }, async () => {
      while (next < batches.length && failuresInARow < MAX_FAILURES && Date.now() - started < DEADLINE_MS) {
        const { region, ids } = batches[next++];
        const answer = await getOffers(ids, region);
        if (!answer) {
          unanswered++;
          failuresInARow++;
          continue;
        }
        failuresInARow = 0;
        const found = answer.filter((p) => p.price > 0);
        const missing = ids.filter((id) => !found.some((p) => p.id === id));
        if (!dry) {
          await savePrices(sql, region, found);
          if (!(await recordSwept(sql, region, found))) unrecorded++;
          await markNotSold(sql, region, missing);
        }
        priced += found.length;
        notSold += missing.length;
      }
    })
  );
  if (!dry) await pruneSwept(sql);
  const summary = { dry, due: due.length, calls: batches.length, priced, notSold, unanswered, unrecorded, ms: Date.now() - started };
  console.warn('refresh-prices', summary);
  res.setHeader('Cache-Control', 'no-store');
  res.status(failuresInARow >= MAX_FAILURES ? 502 : 200).json(summary);
}
