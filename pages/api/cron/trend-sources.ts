import type { NextApiRequest, NextApiResponse } from 'next';
import { authorized } from '../../../lib/admin-auth';
import { searchAliExpress } from '../../../lib/aliexpress';
import { passesFeaturedGate } from '../../../lib/quality';
import { saveProductCopy } from '../../../lib/product-copy';
import { watchProduct } from '../../../lib/trend-velocity';
import { GEO_REGION } from '../../../lib/trend-radar';
import { SEEDS } from '../../../lib/trend-signals';
import { addKeyword, discoveredKeywords, ensureTrendTables, landedProducts } from '../../../lib/trend-store';
import { landingPhrases, listingsNaming, looksLikeProduct, MIN_NAMED_LISTINGS, parseTrendingRss } from '../../../lib/trending-now';

const DEADLINE_MS = 200_000;
const SEARCHES_PER_GEO = 6;
const PAGES_PER_TERM = 4;

/**
 * Two early trend sources, added to the keywords the Google Trends scan reads:
 * - phrases shared by product pages assistants sent visitors to in the last two weeks, for every country,
 *   since an assistant links whichever regional copy it found;
 * - Google's "Trending now" feed per country, kept only when AliExpress has listings naming the term.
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

  const landed = await landedProducts(sql).catch(() => []);
  const phrases = landingPhrases(landed).filter((p) => looksLikeProduct(p, new Set()));
  if (!dry) for (const geo of Object.keys(GEO_REGION)) for (const p of phrases) await addKeyword(sql, geo, p, 'landings', 'assistant-landing');

  const geos: Record<string, { items: number; productShaped: number; searched: number; kept: string[]; error?: string }> = {};
  for (const [geo, region] of Object.entries(GEO_REGION)) {
    const g: (typeof geos)[string] = (geos[geo] = { items: 0, productShaped: 0, searched: 0, kept: [] });
    try {
      const r = await fetch(`https://trends.google.com/trending/rss?geo=${geo}`, { signal: AbortSignal.timeout(10_000) });
      if (!r.ok) throw new Error(`rss ${r.status}`);
      const items = parseTrendingRss(await r.text());
      const known = new Set([...SEEDS, ...phrases, ...(await discoveredKeywords(sql, geo, 200).catch(() => []))]);
      const terms = [...new Set(items.map((i) => i.term.toLowerCase()))].filter((t) => looksLikeProduct(t, known));
      Object.assign(g, { items: items.length, productShaped: terms.length });
      for (const term of terms.slice(0, SEARCHES_PER_GEO)) {
        if (Date.now() - started > DEADLINE_MS) { g.error = 'deadline'; break; }
        g.searched++;
        const gated = (await searchAliExpress(term, region, 20).catch(() => [])).filter(passesFeaturedGate);
        const named = gated.filter((p) => listingsNaming(term, [p]) === 1);
        if (named.length < MIN_NAMED_LISTINGS) continue;
        g.kept.push(term);
        if (dry) continue;
        await addKeyword(sql, geo, term, 'trending-now', 'trending-now');
        for (const p of named.slice(0, PAGES_PER_TERM)) {
          await saveProductCopy(region, p);
          await watchProduct(region, { id: p.id, volume: p.volume, price: p.price }, 'search');
        }
      }
    } catch (e) {
      g.error = String((e as Error).message).slice(0, 80);
    }
  }

  console.log('[TREND-SOURCES]', JSON.stringify({ dry, landed: landed.length, phrases, geos }));
  res.status(200).json({ dry, landed: landed.length, phrases, geos, ms: Date.now() - started });
}
