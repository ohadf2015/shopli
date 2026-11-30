import type { NextApiRequest, NextApiResponse } from 'next';
import { mcpServerCard } from '../../../lib/agent-discovery';
import { SHOPLI_MCP_INFO, SHOPLI_MCP_TOOLS } from '../../../lib/shopli-mcp-tools';

/** MCP server card (SEP-2127), also served at /mcp/server-card and the legacy /.well-known paths. */
export default function handler(req: NextApiRequest, res: NextApiResponse) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, HEAD, OPTIONS');
  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.setHeader('Allow', 'GET, HEAD, OPTIONS');
    return res.status(405).end();
  }
  res.setHeader('Cache-Control', 'public, max-age=3600, s-maxage=86400');
  res.status(200).json(
    mcpServerCard(
      SHOPLI_MCP_INFO,
      SHOPLI_MCP_TOOLS,
      "Is an AliExpress price a real deal? Shopli compares today's price with the prices it recorded for the product on previous days, finds price drops and unbranded alternatives, and estimates Israel import tax. Read-only, no key."
    )
  );
}
