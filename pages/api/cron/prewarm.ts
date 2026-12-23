import type { NextApiRequest, NextApiResponse } from 'next';
import { callsToday, DAILY_CALLS } from '../../../lib/ali-limiter';
import { SITE_URL } from '../../../lib/seo';
import { answerWarmPaths, cdnWasPurged, guideWarmPaths, prewarmPaths, warmPaths } from '../../../lib/prewarm';
import { cronRoute } from '../../../lib/cron-lease';

/**
 * Keeps the slow price pages (mood, winter, trending, collection, compare)
 * inside the CDN's cache window; see lib/prewarm.ts. Same CRON_SECRET bearer
 * contract as the other crons. Runs every 15 minutes, day and night (vercel.json; evening in the US is night in UTC):
 * a full warm on the hour against a ~10 minute fresh window plus an hour of stale-while-revalidate,
 * and in between only when a deploy has emptied the CDN. Every run also rebuilds a few buying guides. The US and UK answers have their own rhythm
 * and go last, so they never hold up the pages above them.
 */
async function handler(req: NextApiRequest, res: NextApiResponse) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return res.status(503).json({ error: 'CRON_SECRET not configured' });
  if (req.headers.authorization !== `Bearer ${secret}`) return res.status(401).json({ error: 'unauthorized' });

  const started = Date.now();
  if ((await callsToday()) >= DAILY_CALLS) {
    console.error('prewarm skipped: daily AliExpress call budget used');
    return res.status(200).json({ ok: true, skipped: 'budget' });
  }
  const pages = new Date(started).getUTCMinutes() < 15 || (await cdnWasPurged(SITE_URL)) ? prewarmPaths() : [];
  // Guides first: they answer from the static copy at once and rebuild behind the request.
  const paths = [...(await guideWarmPaths(started)), ...pages, ...answerWarmPaths(started)];
  // Stop starting pages at 240s so the last in-flight ones finish inside the 300s ceiling.
  const result = await warmPaths(SITE_URL, paths, started + 240_000);
  console.warn('prewarm', { ...result, ms: Date.now() - started });
  res.setHeader('Cache-Control', 'no-store');
  return res.status(200).json({ ok: true, ...result });
}

export default cronRoute('prewarm', handler);
