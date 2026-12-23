import type { NextApiRequest, NextApiResponse } from 'next';
import { sweepRoute } from '../../../lib/ali-limiter';
import { authorized } from '../../../lib/admin-auth';
import { runEngine } from '../../../lib/trend-engine';
import { db } from '../../../lib/trend-store';
import { cronRoute } from '../../../lib/cron-lease';

const DEADLINE_MS = 250_000;

/**
 * Daily: write up to two guides on the topics the trend radar ranks highest,
 * and refresh the stalest published one. `?dry=1` drafts and checks without
 * saving; `?max=N` changes how many new guides one run may write.
 */
async function handler(req: NextApiRequest, res: NextApiResponse) {
  const secret = process.env.CRON_SECRET;
  const cron = !!secret && req.headers.authorization === `Bearer ${secret}`;
  if (!cron && !authorized(req)) return res.status(401).json({ error: 'unauthorized' });
  const sql = db();
  if (!sql) return res.status(503).json({ error: 'DATABASE_URL not configured' });
  const oidc = req.headers['x-vercel-oidc-token'];
  const started = Date.now();
  const results = await runEngine(sql, {
    gatewayToken: typeof oidc === 'string' ? oidc : undefined,
    dry: req.query.dry === '1',
    maxNew: Math.min(Math.max(Number(req.query.max) || 2, 0), 4),
    deadline: started + DEADLINE_MS,
  });
  console.log('[TREND-ARTICLES]', JSON.stringify(results.map((r) => `${r.region}:${r.topic}:${r.status}${r.problems.length ? `:${r.problems[0]}` : ''}`)));
  res.setHeader('Cache-Control', 'no-store');
  res.status(200).json({ results, ms: Date.now() - started });
}

export default cronRoute('trend-articles', sweepRoute('trend-articles', handler));
