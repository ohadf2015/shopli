import type { NextApiRequest, NextApiResponse } from 'next';
import { authorized } from '../../../lib/admin-auth';
import { SITE_URL } from '../../../lib/seo';
import { pickUrls, sitemapLocs, submitIndexNow } from '../../../lib/indexnow';
import { cronRoute } from '../../../lib/cron-lease';

/** Known pages re-announced per day, on top of every new page. */
const REFRESH_PER_DAY = 1000;

/**
 * Tells Bing (and Yandex, Seznam, Naver through IndexNow) about every page in
 * the full sitemap, the ones Google is told to skip included. ChatGPT search reads Bing's index, and Bing had crawled 386 of
 * 7,702 sitemap URLs when this started. `?dry=1` reports without sending.
 */
async function handler(req: NextApiRequest, res: NextApiResponse) {
  const secret = process.env.CRON_SECRET;
  const cron = !!secret && req.headers.authorization === `Bearer ${secret}`;
  if (!cron && !authorized(req)) return res.status(401).json({ error: 'unauthorized' });
  const dbUrl = process.env.DATABASE_URL || process.env.NEON_DATABASE_URL;
  if (!dbUrl) return res.status(503).json({ error: 'DATABASE_URL not configured' });
  const { neon } = require('@neondatabase/serverless');
  const sql = neon(dbUrl);
  const dry = req.query.dry === '1';

  const xml = await fetch(`${SITE_URL}/sitemap.xml?all=1`, { signal: AbortSignal.timeout(60_000) }).then((r) => (r.ok ? r.text() : ''));
  const urls = sitemapLocs(xml);
  if (urls.length < 100) return res.status(502).json({ error: 'sitemap came back short', urls: urls.length });

  await sql`CREATE TABLE IF NOT EXISTS indexnow_sent (url TEXT PRIMARY KEY, sent_on DATE NOT NULL DEFAULT CURRENT_DATE)`;
  const rows: Array<{ url: string; sent_on: string }> = await sql`SELECT url, sent_on::text FROM indexnow_sent`;
  const sentOn = new Map(rows.map((r) => [r.url, r.sent_on]));
  const picked = pickUrls(urls, sentOn, REFRESH_PER_DAY);
  const fresh = picked.filter((u) => !sentOn.has(u)).length;
  if (dry) return res.status(200).json({ dry, sitemap: urls.length, picked: picked.length, fresh, sample: picked.slice(0, 5) });

  const status = await submitIndexNow(picked);
  if (status !== 200 && status !== 202) return res.status(502).json({ error: 'IndexNow refused', status, picked: picked.length });
  await sql`
    INSERT INTO indexnow_sent (url) SELECT * FROM UNNEST(${picked}::text[])
    ON CONFLICT (url) DO UPDATE SET sent_on = CURRENT_DATE`;
  console.warn('indexnow', { sitemap: urls.length, sent: picked.length, fresh, status });
  res.status(200).json({ status, sitemap: urls.length, sent: picked.length, fresh });
}

export default cronRoute('indexnow', handler);
