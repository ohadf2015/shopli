import { randomUUID } from 'crypto';
import type { ServerEvent } from './offsite-click';

/**
 * Which assistants use Shopli's MCP server, and for what. Agents run no page
 * script, so without this their use of the server is invisible: one
 * `mcp_request` event per JSON-RPC request, with the method, the tool, the
 * region, whether it worked and how many products it returned. Nothing the
 * person typed (queries, links) is recorded, only names and counts.
 */

const CLIENT_UAS: Array<[RegExp, string]> = [
  [/openai-mcp|ChatGPT/i, 'chatgpt'],
  [/claude/i, 'claude'],
  [/perplexity/i, 'perplexity'],
  [/cursor/i, 'cursor'],
  [/mistral/i, 'mistral'],
  [/gemini|google/i, 'google'],
  [/vscode|copilot/i, 'vscode'],
  [/python/i, 'python'],
  [/node|undici|axios/i, 'node'],
  [/curl/i, 'curl'],
];

/** A short family name for the client's user agent: a known assistant, a runtime, or its first product token. */
export function clientFamily(ua: string | undefined): string {
  const s = String(ua ?? '').trim();
  if (!s) return 'none';
  for (const [re, name] of CLIENT_UAS) if (re.test(s)) return name;
  const first = s.split(/[\s/;(]/)[0].toLowerCase().replace(/[^a-z0-9._-]/g, '');
  return first.slice(0, 30) || 'other';
}

const label = (v: unknown, max = 40) => {
  const s = String(v ?? '').trim();
  return /^[\w .@+-]{1,80}$/.test(s) ? s.slice(0, max) : undefined;
};

type Rpc = { id?: string | number | null; method?: unknown; params?: any };
type Reply = { id?: string | number | null; result?: any; error?: unknown };

function resultCount(result: any): number | undefined {
  const data = result?.structuredContent;
  if (!data || typeof data !== 'object') return undefined;
  for (const key of ['products', 'picks', 'items', 'guides']) if (Array.isArray(data[key])) return data[key].length;
  if (data.product) return 1;
  return undefined;
}

/** One event per request in the body (a single message or a batch), matched to its reply by id. */
export function mcpRequestEvents(body: unknown, out: unknown, ua: string | undefined, now = new Date()): ServerEvent[] {
  const requests: Rpc[] = (Array.isArray(body) ? body : [body]).filter((m): m is Rpc => !!m && typeof m === 'object' && typeof (m as Rpc).method === 'string');
  const replies: Reply[] = Array.isArray(out) ? out : out ? [out as Reply] : [];
  const family = clientFamily(ua);
  return requests
    .filter((m) => m.method !== 'ping' && !String(m.method).startsWith('notifications/'))
    .map((m) => {
      const reply = m.id === undefined ? undefined : replies.find((r) => r && r.id === m.id);
      const method = String(m.method).slice(0, 40);
      const props: Record<string, unknown> = { method, client_family: family };
      if (method === 'initialize') {
        props.client = label(m.params?.clientInfo?.name);
        props.client_version = label(m.params?.clientInfo?.version, 20);
        props.protocol = label(m.params?.protocolVersion, 20);
      }
      if (method === 'tools/call') {
        props.tool = label(m.params?.name);
        props.region = label(m.params?.arguments?.region, 4);
        props.ok = !!reply && !reply.error && !reply.result?.isError;
        props.results = resultCount(reply?.result);
      }
      if (method === 'resources/read') props.resource = label(String(m.params?.uri ?? '').replace(/^ui:\/\//, ''), 60);
      const insertId = randomUUID();
      return { event: 'mcp_request', distinctId: `mcp-${family}`, timestamp: now.toISOString(), insertId, props };
    });
}
