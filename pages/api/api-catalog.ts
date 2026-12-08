import type { NextApiRequest, NextApiResponse } from 'next';
import { apiCatalog, API_CATALOG_CONTENT_TYPE } from '../../lib/agent-discovery';

/** RFC 9727 API catalog, served at /.well-known/api-catalog (see the rewrite in next.config.js). */
export default function handler(req: NextApiRequest, res: NextApiResponse) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.setHeader('Allow', 'GET, HEAD, OPTIONS');
    return res.status(405).end();
  }
  res.setHeader('Cache-Control', 'public, max-age=3600, s-maxage=86400');
  res.setHeader('Content-Type', API_CATALOG_CONTENT_TYPE);
  res.status(200).send(JSON.stringify(apiCatalog()));
}
