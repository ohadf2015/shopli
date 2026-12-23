import type { NextApiRequest, NextApiResponse } from 'next';
import { authorized } from '../../../lib/admin-auth';
import { stageOf } from '../../../lib/early';
import { dropFind, listFinds, takeFind } from '../../../lib/early-store';
import { db } from '../../../lib/trend-store';
import { tagged } from '../../../lib/call-source';

export const config = { maxDuration: 60 };

/**
 * GET: every early find with its stage and last reading, for desk/early.mjs to measure again.
 * POST {term, clips, names?, what?, sources?}: one find at a time; a new term is checked first. `?dry=1` saves nothing.
 * DELETE ?term=: takes a find off the page.
 */
async function handler(req: NextApiRequest, res: NextApiResponse) {
  res.setHeader('Cache-Control', 'private, no-store');
  if (!authorized(req)) return res.status(401).json({ error: 'unauthorized' });
  const sql = db();
  if (!sql) return res.status(503).json({ error: 'DATABASE_URL not configured' });
  if (req.method === 'DELETE') return res.status(200).json({ dropped: await dropFind(sql, String(req.query.term || '')) });
  if (req.method === 'POST') {
    if (!req.body?.term) return res.status(400).json({ error: 'need term' });
    return res.status(200).json(await takeFind(sql, req.body, new Date().toISOString().slice(0, 10), req.query.dry === '1'));
  }
  const finds = await listFinds(sql);
  res.status(200).json({ finds: finds.map((f) => ({ term: f.term, foundOn: f.foundOn, stage: stageOf(f), last: f.readings[f.readings.length - 1] ?? null })) });
}

export default tagged('admin', handler);
