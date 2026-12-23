import type { NextApiRequest, NextApiResponse } from 'next';
import { authorized } from '../../../lib/admin-auth';
import { ENGINE_REGIONS, radarFor } from '../../../lib/trend-engine';
import { db } from '../../../lib/trend-store';
import { tagged } from '../../../lib/call-source';

/** What the engine would write next, per region, with the readings behind each topic. `?region=uk` for one. */
async function handler(req: NextApiRequest, res: NextApiResponse) {
  res.setHeader('Cache-Control', 'private, no-store');
  if (!process.env.ADMIN_TOKEN) return res.status(503).json({ error: 'ADMIN_TOKEN not configured' });
  if (!authorized(req)) return res.status(401).json({ error: 'Unauthorized' });
  const sql = db();
  if (!sql) return res.status(503).json({ error: 'DATABASE_URL not configured' });
  const one = String(req.query.region || '');
  const regions = one ? ENGINE_REGIONS.filter((r) => r === one) : ENGINE_REGIONS;
  const out = await Promise.all(regions.map(async (region) => ({ region, topics: await radarFor(sql, region).catch((e) => [{ error: String(e).slice(0, 200) }]) })));
  res.status(200).json({ regions: out });
}

export default tagged('admin', handler);
