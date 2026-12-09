import type { NextApiRequest, NextApiResponse } from 'next';
import { SITE_URL } from '../../../lib/seo';
import { cdnWasPurged, prewarmPaths, warmPaths } from '../../../lib/prewarm';

/**
 * Keeps the slow price pages (mood, winter, trending, collection, compare)
 * inside the CDN's cache window; see lib/prewarm.ts. Same CRON_SECRET bearer
 * contract as the other crons. Runs every 15 minutes, day and night (vercel.json; evening in the US is night in UTC):
 * a full warm on the hour against a ~10 minute fresh window plus an hour of stale-while-revalidate,
 * and in between only when a deploy has emptied the CDN.
 */
export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return res.status(503).json({ error: 'CRON_SECRET not configured' });
  if (req.headers.authorization !== `Bearer ${secret}`) return res.status(401).json({ error: 'unauthorized' });

  const started = Date.now();
  if (new Date(started).getUTCMinutes() >= 15 && !(await cdnWasPurged(SITE_URL))) {
    res.setHeader('Cache-Control', 'no-store');
    return res.status(200).json({ ok: true, skipped: 'cdn still warm' });
  }
  // Stop starting pages at 240s so the last in-flight ones finish inside the 300s ceiling.
  const result = await warmPaths(SITE_URL, prewarmPaths(), started + 240_000);
  console.warn('prewarm', { ...result, ms: Date.now() - started });
  res.setHeader('Cache-Control', 'no-store');
  return res.status(200).json({ ok: true, ...result });
}
