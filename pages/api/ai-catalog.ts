import type { NextApiRequest, NextApiResponse } from 'next';
import { aiCatalog } from '../../lib/agent-discovery';
import { SITE_NAME } from '../../lib/seo';

/** AI Catalog, served at /.well-known/ai-catalog.json: every agent-facing resource this site ships. */
export default function handler(req: NextApiRequest, res: NextApiResponse) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, HEAD, OPTIONS');
  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.setHeader('Allow', 'GET, HEAD, OPTIONS');
    return res.status(405).end();
  }
  res.setHeader('Cache-Control', 'public, max-age=3600, s-maxage=86400');
  res.status(200).json(aiCatalog(SITE_NAME));
}
