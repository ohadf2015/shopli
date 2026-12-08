import type { NextApiRequest, NextApiResponse } from 'next';
import { authorized } from '../../../lib/admin-auth';
import { searchAliExpress } from '../../../lib/aliexpress';
import { passesFeaturedGate } from '../../../lib/quality';
import { saveProductCopy } from '../../../lib/product-copy';
import { watchProduct } from '../../../lib/trend-velocity';
import { GEO_REGION } from '../../../lib/trend-radar';
import { SEEDS } from '../../../lib/trend-signals';
import { addKeyword, discoveredKeywords, ensureTrendTables, landedProducts } from '../../../lib/trend-store';
import { landingPhrases, listingsNaming, looksLikeProduct, MIN_NAMED_LISTINGS, trendingTerm } from '../../../lib/trending-now';
import { fetchTrendingNow } from '../../../lib/google-trends';
import { mostPopularTitles, videoPhrases, youtubeEnabled } from '../../../lib/youtube-trends';

const DEADLINE_MS = 200_000;
const SEARCHES_PER_GEO = 6;
const PAGES_PER_TERM = 4;

/**
 * Two early trend sources, added to the keywords the Google Trends scan reads:
 * - phrases shared by product pages assistants sent visitors to in the last two weeks, for every country,
 *   since an assistant links whichever regional copy it found;
 * - Google's "Trending now" feed per country, kept only when AliExpress has listings naming the term;
 * - with TREND_YOUTUBE=1 and YOUTUBE_API_KEY set, phrases shared by YouTube's most popular videos per country,
 *   kept on the same rule.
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

  const stale = ((await sql`SELECT keyword FROM trend_keywords WHERE source = 'trending-now'`) as Array<{ keyword: string }>)
    .map((r) => r.keyword)
    .filter((k) => !trendingTerm(k, new Set()));
  if (!dry && stale.length) await sql`DELETE FROM trend_keywords WHERE source = 'trending-now' AND keyword = ANY(${stale})`;

  const geos: Record<string, { items: number; productShaped: number; searched: number; kept: string[]; youtube?: string[]; error?: string }> = {};
  for (const [geo, region] of Object.entries(GEO_REGION)) {
    const g: (typeof geos)[string] = (geos[geo] = { items: 0, productShaped: 0, searched: 0, kept: [] });
    try {
      const items = await fetchTrendingNow(geo);
      const known = new Set([...SEEDS, ...phrases, ...(await discoveredKeywords(sql, geo, 200).catch(() => []))]);
      const terms = [...new Set(items.map((i) => i.term.toLowerCase()))].filter((t) => trendingTerm(t, known));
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

  if (youtubeEnabled()) {
    for (const [geo, region] of Object.entries(GEO_REGION)) {
      if (Date.now() - started > DEADLINE_MS) break;
      const g = (geos[geo] ??= { items: 0, productShaped: 0, searched: 0, kept: [] });
      g.youtube = [];
      try {
        const known = new Set([...SEEDS, ...phrases, ...(await discoveredKeywords(sql, geo, 200).catch(() => []))]);
        for (const phrase of videoPhrases(await mostPopularTitles(geo), known, 3)) {
          const named = (await searchAliExpress(phrase, region, 20, 'EN').catch(() => [])).filter(passesFeaturedGate).filter((p) => listingsNaming(phrase, [p]) === 1);
          if (named.length < MIN_NAMED_LISTINGS) continue;
          g.youtube.push(phrase);
          if (!dry) await addKeyword(sql, geo, phrase, 'youtube', 'youtube');
        }
      } catch (e) {
        g.error = String((e as Error).message).slice(0, 80);
      }
    }
  }

  console.log('[TREND-SOURCES]', JSON.stringify({ dry, landed: landed.length, phrases, stale, geos }));
  res.status(200).json({ dry, landed: landed.length, phrases, stale, geos, ms: Date.now() - started });
}
