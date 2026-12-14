import type { NextApiRequest, NextApiResponse } from 'next';
import { getOffers, OFFERS_PER_CALL } from '../../../lib/aliexpress';
import { authorized } from '../../../lib/admin-auth';
import { batchByRegion, pricesDue, savePrices } from '../../../lib/price-refresh';

const DEADLINE_MS = 240_000;
/** Below the in-flight cap in lib/aliexpress.ts, and gentle on the app key that live page views share. */
const CONCURRENCY = 4;
const PER_RUN = 3000;
/** AliExpress quotes about a fifth of products lower when ids share a call; the product page asks for one, so this does too. */
const PER_CALL = 1;
/** This many unanswered calls in a row means AliExpress is refusing us, so the run stops and the next one resumes. */
const MAX_FAILURES = 8;

/**
 * Keeps the price of every stored product under a day old, so a card that recommends it can show one.
 * `?dry=1` asks AliExpress without saving; `size` and `limit` set products per call and per run.
 */
export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const secret = process.env.CRON_SECRET;
  const cron = !!secret && req.headers.authorization === `Bearer ${secret}`;
  if (!cron && !authorized(req)) return res.status(401).json({ error: 'unauthorized' });
  const url = process.env.DATABASE_URL || process.env.NEON_DATABASE_URL;
  if (!url) return res.status(503).json({ error: 'DATABASE_URL not configured' });
  const { neon } = require('@neondatabase/serverless');
  const sql = neon(url);

  const started = Date.now();
  const dry = req.query.dry === '1';
  const size = Math.min(OFFERS_PER_CALL, Math.max(1, (dry && Number(req.query.size)) || PER_CALL));
  const limit = Math.min(PER_RUN, Math.max(1, Number(req.query.limit) || PER_RUN));
  const due = await pricesDue(sql, limit);
  const batches = batchByRegion(due, size);

  let next = 0;
  let calls = 0;
  let priced = 0;
  let missing = 0;
  let failedCalls = 0;
  let failuresInARow = 0;
  const prices: Record<string, number> = {};
  await Promise.all(
    Array.from({ length: CONCURRENCY }, async () => {
      while (next < batches.length && failuresInARow < MAX_FAILURES && Date.now() - started < DEADLINE_MS) {
        const { region, ids } = batches[next++];
        calls++;
        const answered = await getOffers(ids, region);
        if (!answered) {
          failedCalls++;
          failuresInARow++;
          continue;
        }
        failuresInARow = 0;
        if (dry) for (const p of answered) prices[`${region}/${p.id}`] = p.price;
        const found = dry ? answered.filter((p) => p.price > 0).length : await savePrices(sql, region, ids, answered);
        priced += found;
        missing += ids.length - found;
      }
    })
  );
  const summary = { dry, due: due.length, calls, priced, missing, failedCalls, ms: Date.now() - started };
  console.warn('refresh-prices', summary);
  res.setHeader('Cache-Control', 'no-store');
  res.status(failuresInARow >= MAX_FAILURES ? 502 : 200).json(dry ? { ...summary, prices } : summary);
}
