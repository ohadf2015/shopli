import type { NextApiRequest, NextApiResponse } from 'next';
import { authorized } from '../../../lib/admin-auth';
import { fetchTrends } from '../../../lib/google-trends';
import { SEEDS, startingFrom, type Signal } from '../../../lib/trend-signals';
import { searchAliExpress } from '../../../lib/aliexpress';
import { passesFeaturedGate } from '../../../lib/quality';
import { saveProductCopy } from '../../../lib/product-copy';
import { watchProduct } from '../../../lib/trend-velocity';

const GEOS: Record<string, { region: string; hl: string }> = {
  US: { region: 'us', hl: 'en-US' }, GB: { region: 'uk', hl: 'en-GB' }, DE: { region: 'de', hl: 'de-DE' },
  IL: { region: 'il', hl: 'he-IL' }, FR: { region: 'fr', hl: 'fr-FR' }, ES: { region: 'es', hl: 'es-ES' }, IT: { region: 'it', hl: 'it-IT' },
};
const DEADLINE_MS = 240_000;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * Google Trends scan, one country per run and three runs a day, because Google throttles one address after about 70 requests. A keyword that
 * jumps while it was flat the days before is "starting"; for those the live
 * AliExpress search runs at once and the best sellers get a saved page copy.
 * Stops on the first blocked request rather than hammering Google.
 */
export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const secret = process.env.CRON_SECRET;
  const cron = !!secret && req.headers.authorization === `Bearer ${secret}`;
  if (!cron && !authorized(req)) return res.status(401).json({ error: 'unauthorized' });
  const url = process.env.DATABASE_URL || process.env.NEON_DATABASE_URL;
  if (!url) return res.status(503).json({ error: 'DATABASE_URL not configured' });
  const sql = require('@neondatabase/serverless').neon(url);
  const started = Date.now();
  const dry = req.query.dry === '1';

  await sql`CREATE TABLE IF NOT EXISTS trend_signals (
    geo TEXT NOT NULL, keyword TEXT NOT NULL, seen_on DATE NOT NULL DEFAULT CURRENT_DATE,
    level NUMERIC NOT NULL, growth NUMERIC NOT NULL, PRIMARY KEY (geo, keyword, seen_on))`;

  const codes = Object.keys(GEOS);
  const day = Math.floor(Date.now() / 86400000);
  const forced = String(req.query.geo || '').toUpperCase();
  const slot = Math.floor(new Date().getUTCHours() / 8);
  const today = forced && GEOS[forced] ? [forced] : [codes[(day * 3 + slot) % codes.length]];
  const read: Signal[] = [];
  let blocked: string | null = null;

  for (const geo of today) {
    for (let i = 0; i < SEEDS.length && !blocked; i += 4) {
      if (Date.now() - started > DEADLINE_MS) { blocked = 'deadline'; break; }
      try {
        for (const r of await fetchTrends(SEEDS.slice(i, i + 4), geo, 'headphones', GEOS[geo].hl)) read.push({ geo, ...r });
      } catch (e) {
        blocked = `${geo}: ${String((e as Error).message).slice(0, 80)}`;
      }
      await sleep(2000);
    }
    if (blocked) break;
  }

  const history: Signal[] = read.length
    ? (await sql`SELECT geo, keyword, level::float AS level, growth::float AS growth FROM trend_signals
        WHERE seen_on >= CURRENT_DATE - 9 AND seen_on < CURRENT_DATE AND geo = ANY(${today})`)
    : [];
  const starting = startingFrom(read, history);

  if (!dry && read.length) {
    await sql`INSERT INTO trend_signals (geo, keyword, level, growth)
      SELECT * FROM UNNEST(${read.map((r) => r.geo)}::text[], ${read.map((r) => r.keyword)}::text[], ${read.map((r) => r.level)}::numeric[], ${read.map((r) => r.growth)}::numeric[])
      ON CONFLICT (geo, keyword, seen_on) DO UPDATE SET level = EXCLUDED.level, growth = EXCLUDED.growth`;
  }

  const pages: Array<{ geo: string; keyword: string; saved: number }> = [];
  for (const s of starting.slice(0, 12)) {
    const region = GEOS[s.geo].region;
    const found = (await searchAliExpress(s.keyword, region, 10).catch(() => [])).filter(passesFeaturedGate).slice(0, 6);
    if (!dry) for (const p of found) { await saveProductCopy(region, p); await watchProduct(region, { id: p.id, volume: p.volume, price: p.price }); }
    pages.push({ geo: s.geo, keyword: s.keyword, saved: found.length });
  }

  console.log('[GOOGLE-TRENDS]', JSON.stringify({ geos: today, read: read.length, starting: starting.map((s) => `${s.geo}:${s.keyword}:${s.growth}`), blocked }));
  res.status(200).json({ dry, geos: today, read: read.length, blocked, starting, pages, ms: Date.now() - started });
}
