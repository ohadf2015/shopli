import type { NextApiRequest, NextApiResponse } from 'next';
import { authorized } from '../../../lib/admin-auth';
import { searchAliExpress } from '../../../lib/aliexpress';
import { passesFeaturedGate } from '../../../lib/quality';
import { saveProductCopy } from '../../../lib/product-copy';
import { watchProduct } from '../../../lib/trend-velocity';
import { GEO_REGION } from '../../../lib/trend-radar';
import { addKeyword, db, ensureTrendTables } from '../../../lib/trend-store';
import { listingsNaming, looksLikeProduct, MIN_NAMED_LISTINGS } from '../../../lib/trending-now';
import { askProductTypes } from '../../../lib/name-types';
import { productTypeContent, risingVideos, type TikTokVideo } from '../../../lib/tiktok-signals';
import { recordRun, type RunResult } from '../../../lib/source-runs';
import { tagged } from '../../../lib/call-source';

export const config = { maxDuration: 120, api: { bodyParser: { sizeLimit: '8mb' } } };

const MAX_VIDEOS = 40;
const MAX_TYPES = 10;
const DEADLINE_MS = 100_000;

/**
 * POST { videos: TikTokVideo[] } from the local social runner. Keeps videos from the last week gaining
 * views fast, names the product in each, and adds a product type as a 'tiktok' trend keyword for every
 * country when AliExpress has listings naming it; those listings are saved and watched so their daily
 * readings start today. A run that could not read TikTok sends { failed: why } instead, so the daily email
 * can tell it from a Mac that was off. `?dry=1` answers without saving.
 */
async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (!authorized(req)) return res.status(401).json({ error: 'unauthorized' });
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
  const sql = db();
  if (!sql) return res.status(503).json({ error: 'DATABASE_URL not configured' });
  const oidc = req.headers['x-vercel-oidc-token'];
  const key = (typeof oidc === 'string' && oidc) || process.env.AI_GATEWAY_API_KEY || process.env.VERCEL_OIDC_TOKEN;
  if (!key) return res.status(503).json({ error: 'no AI Gateway token' });
  const started = Date.now();
  const dry = req.query.dry === '1';
  const note = async (r: RunResult) => {
    console[r.ok ? 'log' : 'error']('[tiktok-signals] run', JSON.stringify(r));
    if (!dry) await recordRun(sql, 'tiktok', r);
  };
  if (typeof req.body?.failed === 'string') {
    await note({ ok: false, read: 0, found: 0, note: req.body.failed });
    return res.status(200).json({ noted: true });
  }
  // Every video read today, new or old: a day with none from the last week is still a good run.
  const read = Math.max(Number(req.body?.read) || 0, Array.isArray(req.body?.videos) ? req.body.videos.length : 0);
  const videos: TikTokVideo[] = Array.isArray(req.body?.videos) ? req.body.videos : [];
  const rising = risingVideos(videos, Date.now() / 1000).slice(0, MAX_VIDEOS);
  if (!rising.length) {
    await note({ ok: read > 0, read, found: 0, note: read ? null : 'no videos were sent' });
    return res.status(200).json({ received: videos.length, rising: 0, kept: [], rejected: [] });
  }

  let types: string[];
  try {
    types = await askProductTypes(productTypeContent(rising), rising.length, key);
  } catch (e) {
    await note({ ok: false, read, found: 0, note: `no model named the products: ${String((e as Error).message)}` });
    return res.status(502).json({ error: String((e as Error).message) });
  }
  const byType = new Map<string, typeof rising>();
  rising.forEach((v, i) => types[i] && looksLikeProduct(types[i], new Set()) && byType.set(types[i], [...(byType.get(types[i]) ?? []), v]));

  await ensureTrendTables(sql);
  await sql`CREATE TABLE IF NOT EXISTS trend_videos (
    url TEXT PRIMARY KEY, keyword TEXT NOT NULL, caption TEXT, views BIGINT NOT NULL, views_per_day INTEGER NOT NULL,
    posted_at TIMESTAMPTZ NOT NULL, first_seen TIMESTAMPTZ NOT NULL DEFAULT now(), last_seen TIMESTAMPTZ NOT NULL DEFAULT now())`;
  const kept: Array<{ keyword: string; videos: number; viewsPerDay: number; listings: number; orders: number }> = [];
  const rejected: Array<{ keyword: string; why: string }> = [];
  for (const [keyword, vids] of [...byType].slice(0, MAX_TYPES)) {
    if (Date.now() - started > DEADLINE_MS) { rejected.push({ keyword, why: 'deadline' }); continue; }
    const found = (await searchAliExpress(keyword, 'us', 20, 'EN').catch(() => [])).filter(passesFeaturedGate);
    const named = found.filter((p) => listingsNaming(keyword, [p]) === 1);
    if (named.length < MIN_NAMED_LISTINGS) { rejected.push({ keyword, why: `${named.length} listings name it` }); continue; }
    kept.push({ keyword, videos: vids.length, viewsPerDay: vids[0].viewsPerDay, listings: named.length, orders: named.reduce((n, p) => n + (p.volume || 0), 0) });
    if (dry) continue;
    for (const v of vids) {
      await sql`INSERT INTO trend_videos (url, keyword, caption, views, views_per_day, posted_at)
        VALUES (${v.url}, ${keyword}, ${v.caption}, ${v.views}, ${v.viewsPerDay}, to_timestamp(${v.postedAt}))
        ON CONFLICT (url) DO UPDATE SET views = EXCLUDED.views, views_per_day = EXCLUDED.views_per_day, last_seen = now()`;
    }
    for (const geo of Object.keys(GEO_REGION)) await addKeyword(sql, geo, keyword, vids[0].url, 'tiktok');
    for (const p of named.slice(0, 4)) {
      await saveProductCopy('us', p).catch(() => {});
      await watchProduct('us', { id: p.id, volume: p.volume, price: p.price }, 'search').catch(() => false);
    }
  }
  await note({ ok: true, read, found: kept.length });
  console.log('[tiktok-signals]', JSON.stringify({ received: videos.length, rising: rising.length, kept: kept.map((k) => k.keyword), rejected }));
  res.setHeader('Cache-Control', 'no-store');
  res.status(200).json({ received: videos.length, rising: rising.length, kept, rejected, ms: Date.now() - started });
}

export default tagged('admin', handler);
