import type { NextApiRequest, NextApiResponse } from 'next';
import { authorized } from '../../../lib/admin-auth';
import { articleClicks, db, listArticles, setStatus, type ArticleStatus } from '../../../lib/trend-store';

const ACTIONS: Record<string, ArticleStatus> = { publish: 'published', retire: 'retired', hold: 'draft' };

/**
 * GET: every guide the engine wrote, with its status, the checks it failed
 * and the buy clicks it earned in 28 days. POST {slug, region, action}:
 * publish, hold (back to draft) or retire (taken off the site).
 */
export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  res.setHeader('Cache-Control', 'private, no-store');
  if (!process.env.ADMIN_TOKEN) return res.status(503).json({ error: 'ADMIN_TOKEN not configured' });
  if (!authorized(req)) return res.status(401).json({ error: 'Unauthorized' });
  const sql = db();
  if (!sql) return res.status(503).json({ error: 'DATABASE_URL not configured' });

  if (req.method === 'POST') {
    const { slug, region, action } = (typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body) || {};
    const status = ACTIONS[String(action)];
    if (!slug || !region || !status) return res.status(400).json({ error: 'need slug, region and action (publish, hold or retire)' });
    const ok = await setStatus(sql, String(slug), String(region), status);
    return res.status(ok ? 200 : 404).json({ ok, slug, region, status });
  }

  const [articles, clicks] = await Promise.all([listArticles(sql, req.query.region ? String(req.query.region) : undefined), articleClicks(sql)]);
  res.status(200).json({
    articles: articles
      .filter((a) => !a.slug.startsWith('skip-') || req.query.all === '1')
      .map((a) => ({
        slug: a.slug,
        region: a.region,
        topic: a.topic,
        status: a.status,
        title: a.post?.title ? Object.values(a.post.title)[0] : null,
        url: a.status === 'published' ? `/${a.region}/blog/${a.slug}` : null,
        clicks28d: clicks.get(`${a.region}/${a.slug}`) ?? 0,
        problems: a.problems,
        createdAt: a.createdAt,
        publishedAt: a.publishedAt,
        refreshedAt: a.refreshedAt,
      })),
  });
}
