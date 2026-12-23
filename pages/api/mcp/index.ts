import type { NextApiRequest, NextApiResponse } from 'next';
import { waitUntil } from '@vercel/functions';
import { handleMcp } from '../../../lib/mcp';
import { SHOPLI_MCP_INFO, SHOPLI_MCP_TOOLS } from '../../../lib/shopli-mcp-tools';
import { MCP_CARD_PATH } from '../../../lib/agent-discovery';
import { SITE_URL } from '../../../lib/seo';
import { mcpOriginAllowed } from '../../../lib/mcp-origin';
import { mcpRequestEvents } from '../../../lib/agent-telemetry';
import { sendServerEvents } from '../../../lib/offsite-click';
import { tagged } from '../../../lib/call-source';

export const config = { maxDuration: 30 };

async function handler(req: NextApiRequest, res: NextApiResponse) {
  // Clients outside a browser send no Origin and pass. A browser page must be on the allowlist
  // (lib/mcp-origin.ts); it is answered with its own origin, never a wildcard.
  const origin = req.headers.origin;
  res.setHeader('Vary', 'Origin');
  if (!mcpOriginAllowed(origin)) {
    return res.status(403).json({ jsonrpc: '2.0', id: null, error: { code: -32000, message: 'Origin not allowed' } });
  }
  res.setHeader('Access-Control-Allow-Origin', typeof origin === 'string' && origin ? origin : '*');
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
      serverCard: `${SITE_URL}${MCP_CARD_PATH}`,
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
  // Which assistants call which tools; sent after the answer so it never slows one down.
  try {
    waitUntil(sendServerEvents(mcpRequestEvents(body, out, req.headers['user-agent']), 3000));
  } catch {}
  if (out === null) return res.status(202).end();
  res.status(200).json(out);
}

export default tagged('mcp', handler);
