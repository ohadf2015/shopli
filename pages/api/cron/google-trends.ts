import type { NextApiRequest, NextApiResponse } from 'next';
import { authorized } from '../../../lib/admin-auth';
import { cookie, fetchRisingQueries, fetchTrends } from '../../../lib/google-trends';
import { DISCOVERY_TERMS, SEEDS, startingFrom, worthScanning, type Signal } from '../../../lib/trend-signals';
import { addKeyword, discoveredKeywords, ensureTrendTables } from '../../../lib/trend-store';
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
 * Google Trends scan, one country per run and three runs a day, because Google throttles one address after about 70 requests.
 * Each run first reads the rising searches under one broad term ("toy", "gift" and so on) and adds the ones AliExpress sells
 * to the list for 30 days, so a new craze is scanned before anyone names it. A keyword that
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

  await ensureTrendTables(sql);

  const codes = Object.keys(GEOS);
  const day = Math.floor(Date.now() / 86400000);
  const forced = String(req.query.geo || '').toUpperCase();
  const slot = Math.floor(new Date().getUTCHours() / 8);
  const today = forced && GEOS[forced] ? [forced] : [codes[(day * 3 + slot) % codes.length]];
  const read: Signal[] = [];
  let blocked: string | null = null;

  const discovered: Array<{ geo: string; keyword: string; rise: number }> = [];
  for (const geo of today) {
    // One cookie per run: fetching it per request spent a third of Google's ~70-request allowance.
    const jar = await cookie(geo).catch(() => '');
    const extra = (await discoveredKeywords(sql, geo).catch(() => [])).filter((k) => !SEEDS.includes(k));
    const keywords = [...SEEDS, ...extra];

    // New names first: the rising searches under one broad term, kept when AliExpress sells them.
    const term = DISCOVERY_TERMS[(day * 3 + slot) % DISCOVERY_TERMS.length];
    try {
      const known = new Set(keywords);
      for (const q of await fetchRisingQueries(term, geo, GEOS[geo].hl, jar)) {
        if (!worthScanning(q.query, q.rise, known) || discovered.length >= 6) continue;
        const sold = (await searchAliExpress(q.query, GEOS[geo].region, 10).catch(() => [])).filter(passesFeaturedGate);
        if (sold.length < 3) continue;
        discovered.push({ geo, keyword: q.query, rise: q.rise });
        if (!dry) await addKeyword(sql, geo, q.query, term);
      }
    } catch (e) {
      blocked = `${geo} rising: ${String((e as Error).message).slice(0, 80)}`;
    }
    await sleep(2000);

    for (let i = 0; i < keywords.length && !blocked; i += 4) {
      if (Date.now() - started > DEADLINE_MS) { blocked = 'deadline'; break; }
      try {
        for (const r of await fetchTrends(keywords.slice(i, i + 4), geo, 'headphones', GEOS[geo].hl, jar)) read.push({ geo, ...r });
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
    const isStart = new Set(starting.map((s) => `${s.geo}/${s.keyword}`));
    await sql`INSERT INTO trend_signals (geo, keyword, level, growth, starting)
      SELECT * FROM UNNEST(${read.map((r) => r.geo)}::text[], ${read.map((r) => r.keyword)}::text[], ${read.map((r) => r.level)}::numeric[], ${read.map((r) => r.growth)}::numeric[], ${read.map((r) => isStart.has(`${r.geo}/${r.keyword}`))}::boolean[])
      ON CONFLICT (geo, keyword, seen_on) DO UPDATE SET level = EXCLUDED.level, growth = EXCLUDED.growth, starting = EXCLUDED.starting`;
  }

  const pages: Array<{ geo: string; keyword: string; saved: number }> = [];
  for (const s of starting.slice(0, 12)) {
    const region = GEOS[s.geo].region;
    const found = (await searchAliExpress(s.keyword, region, 10).catch(() => [])).filter(passesFeaturedGate).slice(0, 6);
    if (!dry) for (const p of found) { await saveProductCopy(region, p); await watchProduct(region, { id: p.id, volume: p.volume, price: p.price }, 'search'); }
    pages.push({ geo: s.geo, keyword: s.keyword, saved: found.length });
  }

  console.log('[GOOGLE-TRENDS]', JSON.stringify({ geos: today, read: read.length, discovered: discovered.map((d) => `${d.geo}:${d.keyword}`), starting: starting.map((s) => `${s.geo}:${s.keyword}:${s.growth}`), blocked }));
  res.status(200).json({ dry, geos: today, read: read.length, blocked, discovered, starting, pages, ms: Date.now() - started });
}
