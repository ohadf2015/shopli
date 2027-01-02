import type { NextApiRequest, NextApiResponse } from 'next';
import { authorized } from '../../../lib/admin-auth';
import { deskDraft, deskJob } from '../../../lib/trend-engine';
import { parseDraft } from '../../../lib/trend-article';
import { db } from '../../../lib/trend-store';
import { tagged } from '../../../lib/call-source';

export const config = { maxDuration: 120, api: { bodyParser: { sizeLimit: '2mb' } } };

/**
 * The writing desk on the owner's Mac (desk/guides.mjs). GET: the next guide to write, with its measured facts; `?slug=` asks for one published guide again.
 * POST {topic, facts, draft, slug?, last?}: runs the publishing gate and publishes a draft that passes. `?dry=1` only checks.
 */
async function handler(req: NextApiRequest, res: NextApiResponse) {
  res.setHeader('Cache-Control', 'private, no-store');
  if (!authorized(req)) return res.status(401).json({ error: 'unauthorized' });
  const sql = db();
  if (!sql) return res.status(503).json({ error: 'DATABASE_URL not configured' });
  const oidc = req.headers['x-vercel-oidc-token'];
  if (req.method !== 'POST') return res.status(200).json({ job: await deskJob(sql, typeof req.query.slug === 'string' ? req.query.slug : undefined, typeof oidc === 'string' ? oidc : undefined) });
  const { topic, facts, draft, slug, last } = req.body || {};
  const parsed = draft && parseDraft(JSON.stringify(draft));
  if (!topic || !facts?.region || !Array.isArray(facts.listings) || !parsed) return res.status(400).json({ error: 'need topic, facts and draft' });
  const out = await deskDraft(sql, { topic, facts, draft: parsed, slug, last: !!last, dry: req.query.dry === '1' });
  // A rewrite may correct a price or safety advice; the old page would otherwise stay up for an hour.
  if (out.status === 'published' && out.url) await res.revalidate(new URL(out.url).pathname).catch((e) => console.warn('[trend-desk] page not refreshed', String(e).slice(0, 200)));
  res.status(200).json(out);
}

export default tagged('admin', handler);
