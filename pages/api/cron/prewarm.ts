import type { NextApiRequest, NextApiResponse } from 'next';
import { SITE_URL } from '../../../lib/seo';
import { prewarmPaths, warmPaths } from '../../../lib/prewarm';

/**
 * Keeps the slow price pages (mood, winter, trending, collection, compare)
 * inside the CDN's cache window; see lib/prewarm.ts. Same CRON_SECRET bearer
 * contract as the other crons. Runs every 30 minutes, day and night (vercel.json; evening in the US is night in UTC),
 * against a ~10 minute fresh window plus 30 minutes of stale-while-revalidate.
 */
export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return res.status(503).json({ error: 'CRON_SECRET not configured' });
  if (req.headers.authorization !== `Bearer ${secret}`) return res.status(401).json({ error: 'unauthorized' });

  const started = Date.now();
  // Stop starting pages at 240s so the last in-flight ones finish inside the 300s ceiling.
  const result = await warmPaths(SITE_URL, prewarmPaths(), started + 240_000);
  console.warn('prewarm', { ...result, ms: Date.now() - started });
  res.setHeader('Cache-Control', 'no-store');
  return res.status(200).json({ ok: true, ...result });
}
