import type { NextApiRequest, NextApiResponse } from 'next';
import { handleMcp } from '../../lib/mcp';
import { SHOPLI_MCP_INFO, SHOPLI_MCP_TOOLS } from '../../lib/shopli-mcp-tools';

export const config = { maxDuration: 30 };

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Accept, Mcp-Session-Id, Mcp-Protocol-Version, Authorization');
  res.setHeader('Cache-Control', 'no-store');
  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST, OPTIONS');
    return res.status(405).json({
      name: SHOPLI_MCP_INFO.title,
      transport: 'streamable-http (stateless, JSON responses)',
      usage: 'POST JSON-RPC 2.0 messages to this URL.',
      tools: SHOPLI_MCP_TOOLS.map((t) => t.name),
    });
  }
  let body = req.body;
  if (typeof body === 'string') {
    try {
      body = JSON.parse(body);
    } catch {
      return res.status(400).json({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } });
    }
  }
  const oidc = req.headers['x-vercel-oidc-token'];
  const out = await handleMcp(body, SHOPLI_MCP_TOOLS, SHOPLI_MCP_INFO, { gatewayToken: typeof oidc === 'string' ? oidc : undefined });
  if (out === null) return res.status(202).end();
  res.status(200).json(out);
}
