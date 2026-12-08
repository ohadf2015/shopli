import type { NextApiRequest, NextApiResponse } from 'next';
import { authorized } from '../../../lib/admin-auth';
import { db } from '../../../lib/trend-store';
import { listTrendPages, setTrendPageStatus } from '../../../lib/trend-page-store';

/**
 * GET: every trend page with its status and the gates it fails.
 * POST {"slug","region","action":"hold"|"retire"}: take a page down. Going live is
 * only ever the daily run's decision, after the gates pass.
 */
export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (!authorized(req)) return res.status(401).json({ error: 'unauthorized' });
  const sql = db();
  if (!sql) return res.status(503).json({ error: 'DATABASE_URL not configured' });
  res.setHeader('Cache-Control', 'no-store');
  if (req.method === 'POST') {
    const { slug, region, action } = (req.body || {}) as { slug?: string; region?: string; action?: string };
    const status = action === 'hold' ? 'held' : action === 'retire' ? 'retired' : null;
    if (!slug || !region || !status) return res.status(400).json({ error: 'slug, region and action (hold or retire) are required' });
    return res.status(200).json({ ok: await setTrendPageStatus(sql, slug, region, status) });
  }
  const region = typeof req.query.region === 'string' ? req.query.region : undefined;
  const pages = await listTrendPages(sql, region);
  res.status(200).json({
    pages: pages.map((p) => ({
      slug: p.slug, region: p.region, topic: p.topic, status: p.status, name: p.body.name, source: p.body.source,
      listings: p.body.listings.length, problems: p.problems, createdOn: p.createdOn, liveOn: p.liveOn, refreshedOn: p.refreshedOn,
    })),
  });
}
