import type { NextApiRequest, NextApiResponse } from 'next';
import { sweepRoute } from '../../../lib/ali-limiter';
import { authorized } from '../../../lib/admin-auth';
import { searchAliExpress } from '../../../lib/aliexpress';
import { passesFeaturedGate } from '../../../lib/quality';
import { saveProductCopy } from '../../../lib/product-copy';
import { watchProduct } from '../../../lib/trend-velocity';
import { FEED_GEOS, GEO_REGION } from '../../../lib/trend-radar';
import { SEEDS } from '../../../lib/trend-signals';
import { addKeyword, discoveredKeywords, ensureTrendTables, landedProducts } from '../../../lib/trend-store';
import { landingTypes, listingsNaming, listingTypeContent, looksLikeProduct, MIN_NAMED_LISTINGS, searchTermContent, trendingTerm, type LandingType } from '../../../lib/trending-now';
import { askProductTypes } from '../../../lib/name-types';
import { fetchTrendingNow } from '../../../lib/google-trends';
import { mostPopularTitles, videoPhrases, youtubeEnabled } from '../../../lib/youtube-trends';
import { cronRoute } from '../../../lib/cron-lease';

const DEADLINE_MS = 200_000;
const SEARCHES_PER_GEO = 6;
const PAGES_PER_TERM = 4;
const MAX_TERMS_ASKED = 150;
/** Per naming call, of which there are two. No search starts past DEADLINE_MS, so the run ends under its 300 s limit. */
const NAMING = { attemptMs: 20_000, budgetMs: 45_000 };

/**
 * Early trend sources, added to the keywords the Google Trends scan reads:
 * - product types named from the pages assistants sent visitors to in the last two weeks, for the
 *   countries those visits came from; the set is replaced each run;
 * - Google's "Trending now" feed per country, kept only when the model reads the term as a product
 *   search and AliExpress has listings naming it;
 * - with TREND_YOUTUBE=1 and YOUTUBE_API_KEY set, phrases shared by YouTube's most popular videos per country,
 *   kept on the same listing rule.
 * When no model answers, the stored keywords stay as they are and the run ends as a failure (502).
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
  await ensureTrendTables(sql);
  const oidc = req.headers['x-vercel-oidc-token'];
  const key = (typeof oidc === 'string' && oidc) || process.env.AI_GATEWAY_API_KEY || process.env.VERCEL_OIDC_TOKEN || '';
  const failures: string[] = [];
  const fail = (what: string) => (e: unknown) => {
    failures.push(`${what}: ${String((e as Error)?.message ?? e).slice(0, 400)}`);
    return null;
  };
  const name = async (what: string, content: ReturnType<typeof listingTypeContent>, count: number) =>
    !count ? null : !key ? fail(what)('no AI Gateway token') : askProductTypes(content, count, key, NAMING).catch(fail(what));

  // Two-word phrases from before the model named landings ("port til") go whether or not it answers today.
  if (!dry) await sql`DELETE FROM trend_keywords WHERE source = 'assistant-landing' AND parent = 'landings'`;

  const landed = (await landedProducts(sql).catch(fail('landings read'))) ?? [];
  const landedTypes = await name('landing names', listingTypeContent(landed.map((p) => p.title)), landed.length);
  if (landedTypes && !landedTypes.some(Boolean)) fail('landing names')('no listing got a product type');
  const landings: LandingType[] = [];
  if (landedTypes) {
    const named = landingTypes(landed.map((p, i) => ({ ...p, type: landedTypes[i] }))).filter((c) => looksLikeProduct(c.type, new Set()));
    for (const c of named) {
      if (Date.now() - started > DEADLINE_MS) break;
      const ids = new Set(c.products.filter((p) => listingsNaming(c.type, [p])).map((p) => p.id));
      if (ids.size < MIN_NAMED_LISTINGS) {
        const found = (await searchAliExpress(c.type, GEO_REGION[c.geos[0]], 20, 'EN').catch(() => [])).filter(passesFeaturedGate);
        for (const p of found) if (listingsNaming(c.type, [p])) ids.add(p.id);
      }
      if (ids.size >= MIN_NAMED_LISTINGS) landings.push(c);
    }
    if (!dry && named.length) {
      for (const c of landings) for (const geo of c.geos) await addKeyword(sql, geo, c.type, 'landing-type', 'assistant-landing');
      // Kept on the name alone: a listing search that failed today is no reason to drop a keyword.
      const keep = named.flatMap((c) => c.geos.map((geo) => `${geo}|${c.type}`));
      await sql`DELETE FROM trend_keywords WHERE source = 'assistant-landing' AND NOT (geo || '|' || keyword = ANY(${keep}))`;
    }
  }
  const phrases = landings.map((c) => c.type);

  const geos: Record<string, { items: number; productShaped: number; searched: number; kept: string[]; notProducts?: string[]; youtube?: string[]; error?: string }> = {};
  const feedTerms: Record<string, string[]> = {};
  for (const geo of FEED_GEOS) {
    const g: (typeof geos)[string] = (geos[geo] = { items: 0, productShaped: 0, searched: 0, kept: [] });
    if (Date.now() - started > DEADLINE_MS) { g.error = 'deadline'; continue; }
    try {
      const items = await fetchTrendingNow(geo);
      const known = new Set([...SEEDS, ...phrases, ...(await discoveredKeywords(sql, geo, 200).catch(() => []))]);
      feedTerms[geo] = [...new Set(items.map((i) => i.term.toLowerCase()))].filter((t) => trendingTerm(t, known));
      Object.assign(g, { items: items.length, productShaped: feedTerms[geo].length });
    } catch (e) {
      g.error = String((e as Error).message).slice(0, 80);
    }
  }

  const existing = ((await sql`SELECT DISTINCT keyword FROM trend_keywords WHERE source = 'trending-now'`) as Array<{ keyword: string }>).map((r) => r.keyword);
  const asked = [...new Set([...existing, ...Object.values(feedTerms).flat()])].slice(0, MAX_TERMS_ASKED);
  const verdicts = await name('trending terms', searchTermContent(asked), asked.length);
  const products = verdicts ? new Set(asked.filter((_, i) => verdicts[i])) : null;
  const stale = existing.filter((k) => !trendingTerm(k, new Set()) || (products && !products.has(k)));
  if (!dry && stale.length) await sql`DELETE FROM trend_keywords WHERE source = 'trending-now' AND keyword = ANY(${stale})`;

  for (const geo of FEED_GEOS) {
    const region = GEO_REGION[geo];
    const g = geos[geo];
    if (!products) break;
    g.notProducts = (feedTerms[geo] ?? []).filter((t) => !products.has(t));
    for (const term of (feedTerms[geo] ?? []).filter((t) => products.has(t)).slice(0, SEARCHES_PER_GEO)) {
      if (Date.now() - started > DEADLINE_MS) { g.error = 'deadline'; break; }
      g.searched++;
      try {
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
      } catch (e) {
        g.error = String((e as Error).message).slice(0, 80);
      }
    }
  }

  if (youtubeEnabled()) {
    for (const geo of FEED_GEOS) {
      const region = GEO_REGION[geo];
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

  const out = { dry, failures, landed: landed.length, landings: landings.map((c) => ({ type: c.type, geos: c.geos, products: c.products.length })), stale, geos };
  if (failures.length) console.error('[TREND-SOURCES] FAILED', JSON.stringify(out));
  else console.log('[TREND-SOURCES]', JSON.stringify(out));
  res.status(failures.length ? 502 : 200).json({ ...out, ms: Date.now() - started });
}

export default cronRoute('trend-sources', sweepRoute('trend-sources', handler));
