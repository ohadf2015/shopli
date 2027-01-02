import type { NextApiRequest, NextApiResponse } from 'next';
import { sweepRoute } from '../../../lib/ali-limiter';
import { authorized } from '../../../lib/admin-auth';
import { ENGINE_REGIONS } from '../../../lib/trend-engine';
import { db, landingKeywords } from '../../../lib/trend-store';
import { runTrendPages, type RunOutcome } from '../../../lib/trend-page-run';
import { cronRoute } from '../../../lib/cron-lease';

const DEADLINE_MS = 270_000;
/** Scheduled runs that also try new topics (UTC); the ones between only re-read pages. */
const NEW_TOPIC_HOURS = [5, 13, 21];

/**
 * Every two hours: re-read the trend pages that are due, and three times a day build new ones from
 * what assistants send visitors to and what the trend radar sees rising. A page
 * stays noindex until it passes every gate in lib/trend-page.ts.
 * `?dry=1` builds and checks without saving; `?region=xx` runs one region.
 */
async function handler(req: NextApiRequest, res: NextApiResponse) {
  const secret = process.env.CRON_SECRET;
  const cron = !!secret && req.headers.authorization === `Bearer ${secret}`;
  if (!cron && !authorized(req)) return res.status(401).json({ error: 'unauthorized' });
  const sql = db();
  if (!sql) return res.status(503).json({ error: 'DATABASE_URL not configured' });
  const oidc = req.headers['x-vercel-oidc-token'];
  const started = Date.now();
  const only = String(req.query.region || '');
  const regions = ENGINE_REGIONS.filter((r) => !only || r === only);
  const landed: Record<string, string[]> = {};
  const results: RunOutcome[] = [];
  // Each region gets an even share of the time, so the last one is not starved.
  for (const [i, region] of regions.entries()) {
    landed[region] = await landingKeywords(sql, region);
    const deadline = started + Math.round((DEADLINE_MS * (i + 1)) / regions.length);
    results.push(
      ...(await runTrendPages(sql, region, {
        gatewayToken: typeof oidc === 'string' ? oidc : undefined,
        dry: req.query.dry === '1',
        deadline,
        landed: landed[region],
        recheckOnly: cron && !NEW_TOPIC_HOURS.includes(new Date(started).getUTCHours()),
      }).catch((e) => {
        console.warn('[trend-pages]', region, String(e).slice(0, 200));
        return [] as RunOutcome[];
      }))
    );
  }
  console.log('[TREND-PAGES]', JSON.stringify(results.map((r) => `${r.region}:${r.slug}:${r.was}->${r.now}${r.problems.length ? `:${r.problems[0]}` : ''}`)));
  res.setHeader('Cache-Control', 'no-store');
  res.status(200).json({ landed, results, ms: Date.now() - started });
}

export default cronRoute('trend-pages', sweepRoute('trend-pages', handler));
