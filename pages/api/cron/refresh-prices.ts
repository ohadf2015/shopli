import type { NextApiRequest, NextApiResponse } from 'next';
import { getOffer } from '../../../lib/aliexpress';
import { authorized } from '../../../lib/admin-auth';
import { pricesDue, savePrice } from '../../../lib/price-refresh';

const DEADLINE_MS = 240_000;
/** Below the in-flight cap in lib/aliexpress.ts; live page views share the app key. */
const CONCURRENCY = 6;
const PER_RUN = 3000;
/** This many unanswered calls in a row means AliExpress is refusing us, so the run stops and the next one resumes. */
const MAX_FAILURES = 12;

/**
 * Keeps the price of every stored product about a day old at most, so a card that recommends it can show one.
 * `?dry=1` asks AliExpress without saving; `limit` caps the products in a run.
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
  const due = await pricesDue(sql, Math.min(PER_RUN, Math.max(1, Number(req.query.limit) || PER_RUN)));

  let next = 0;
  let priced = 0;
  let missing = 0;
  let unanswered = 0;
  let failuresInARow = 0;
  await Promise.all(
    Array.from({ length: CONCURRENCY }, async () => {
      while (next < due.length && failuresInARow < MAX_FAILURES && Date.now() - started < DEADLINE_MS) {
        const product = due[next++];
        const answer = await getOffer(product.id, product.region);
        if (!answer) {
          unanswered++;
          failuresInARow++;
          continue;
        }
        failuresInARow = 0;
        const found = dry ? answer[0]?.price > 0 : await savePrice(sql, product, answer[0]);
        if (found) priced++;
        else missing++;
      }
    })
  );
  const summary = { dry, due: due.length, priced, missing, unanswered, ms: Date.now() - started };
  console.warn('refresh-prices', summary);
  res.setHeader('Cache-Control', 'no-store');
  res.status(failuresInARow >= MAX_FAILURES ? 502 : 200).json(summary);
}
