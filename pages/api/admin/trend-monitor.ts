import type { NextApiRequest, NextApiResponse } from 'next';
import { authorized } from '../../../lib/admin-auth';
import { ownerOnly } from '../../../lib/admin-session';
import { db } from '../../../lib/trend-store';
import { readTrendMonitor } from '../../../lib/trend-monitor';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (!authorized(req) && !(await ownerOnly(req))) return res.status(401).json({ error: 'unauthorized' });
  const sql = db();
  if (!sql) return res.status(503).json({ error: 'DATABASE_URL not configured' });
  res.setHeader('Cache-Control', 'no-store');
  res.status(200).json(await readTrendMonitor(sql));
}
