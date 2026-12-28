import type { NextApiRequest, NextApiResponse } from 'next';
import { sweepRoute } from '../../../lib/ali-limiter';
import { authorized } from '../../../lib/admin-auth';
import { fetchTrendingNow, rssSignals, rssStarting } from '../../../lib/google-trends';
import { SEEDS, type Signal } from '../../../lib/trend-signals';
import { discoveredKeywords, ensureTrendTables } from '../../../lib/trend-store';
import { FEED_GEOS, GEO_REGION } from '../../../lib/trend-radar';
import { searchAliExpress } from '../../../lib/aliexpress';
import { passesFeaturedGate } from '../../../lib/quality';
import { saveProductCopy } from '../../../lib/product-copy';
import { watchProduct } from '../../../lib/trend-velocity';
import { listingsNaming } from '../../../lib/trending-now';
import { recordRun } from '../../../lib/source-runs';
import { cronRoute } from '../../../lib/cron-lease';

const DEADLINE_MS = 240_000;

/**
 * Search signal for the trend radar, from Google's public "Trending now" feed
 * for each country the radar scans (lib/google-trends.ts). Every keyword the
 * feed names gets a reading for the day, kept at its highest across the day's
 * runs; one that appears after days without it is "starting", and for those the
 * best AliExpress listings naming it get a saved page copy and a daily reading.
 * New phrases from the feed are added to the keyword list by /api/cron/trend-sources.
 */
async function handler(req: NextApiRequest, res: NextApiResponse) {
  const secret = process.env.CRON_SECRET;
  const cron = !!secret && req.headers.authorization === `Bearer ${secret}`;
  if (!cron && !authorized(req)) return res.status(401).json({ error: 'unauthorized' });
  const url = process.env.DATABASE_URL || process.env.NEON_DATABASE_URL;
  if (!url) return res.status(503).json({ error: 'DATABASE_URL not configured' });
  const sql = require('@neondatabase/serverless').neon(url);
  const started = Date.now();
  const dry = req.query.dry === '1';
  const today = new Date().toISOString().slice(0, 10);
  await ensureTrendTables(sql);

  const forced = String(req.query.geo || '').toUpperCase();
  const geos = FEED_GEOS.includes(forced) ? [forced] : FEED_GEOS;
  const read: Array<Signal & { starting: boolean }> = [];
  const errors: Record<string, string> = {};
  const items: Record<string, number> = {};

  for (const geo of geos) {
    try {
      const feed = await fetchTrendingNow(geo);
      items[geo] = feed.length;
      const keywords = [...SEEDS, ...(await discoveredKeywords(sql, geo, 200).catch(() => [] as string[]))];
      const history: Array<Signal & { seenOn: string }> = (
        await sql`SELECT geo, keyword, level::float AS level, growth::float AS growth, seen_on::text AS seen_on FROM trend_signals
          WHERE geo = ${geo} AND seen_on >= CURRENT_DATE - 9 AND seen_on < CURRENT_DATE`
      ).map((r: any) => ({ geo: r.geo, keyword: r.keyword, level: r.level, growth: r.growth, seenOn: r.seen_on }));
      for (const s of rssSignals(geo, feed, keywords, history)) read.push({ ...s, starting: rssStarting(s, history, today) });
    } catch (e) {
      errors[geo] = String((e as Error).message).slice(0, 80);
    }
  }

  // Most days no search in the feed names a product. That is a good run with nothing found, not a silent feed.
  const searches = Object.values(items).reduce((n, x) => n + x, 0);
  if (!dry && !forced) {
    const failed = geos.filter((g) => !items[g]).map((g) => `${g}: ${errors[g] ?? 'empty feed'}`);
    await recordRun(sql, 'google-trends', { ok: searches > 0, read: searches, found: read.length, note: failed.join(', ') });
  }

  if (!dry && read.length) {
    await sql`INSERT INTO trend_signals (geo, keyword, level, growth, starting)
      SELECT * FROM UNNEST(${read.map((r) => r.geo)}::text[], ${read.map((r) => r.keyword)}::text[], ${read.map((r) => r.level)}::numeric[], ${read.map((r) => r.growth)}::numeric[], ${read.map((r) => r.starting)}::boolean[])
      ON CONFLICT (geo, keyword, seen_on) DO UPDATE SET level = GREATEST(trend_signals.level, EXCLUDED.level),
        growth = GREATEST(trend_signals.growth, EXCLUDED.growth), starting = trend_signals.starting OR EXCLUDED.starting`;
  }

  const pages: Array<{ geo: string; keyword: string; saved: number }> = [];
  for (const s of read.filter((r) => r.starting).slice(0, 12)) {
    if (Date.now() - started > DEADLINE_MS) break;
    const region = GEO_REGION[s.geo];
    const found = (await searchAliExpress(s.keyword, region, 20, 'EN').catch(() => []))
      .filter(passesFeaturedGate)
      .filter((p) => listingsNaming(s.keyword, [p]) === 1)
      .slice(0, 6);
    if (!dry) for (const p of found) { await saveProductCopy(region, p); await watchProduct(region, { id: p.id, volume: p.volume, price: p.price }, 'search'); }
    pages.push({ geo: s.geo, keyword: s.keyword, saved: found.length });
  }

  console.log('[GOOGLE-TRENDS]', JSON.stringify({ geos, items, read: read.length, starting: read.filter((r) => r.starting).map((s) => `${s.geo}:${s.keyword}`), errors }));
  res.status(200).json({ dry, geos, read, errors, pages, ms: Date.now() - started });
}

export default cronRoute('google-trends', sweepRoute('google-trends', handler));
