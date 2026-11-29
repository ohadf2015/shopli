/**
 * A stateless MCP server over Streamable HTTP: every POST carries one JSON-RPC
 * message (or a batch) and gets plain JSON back. No sessions, no SSE stream,
 * which the spec allows and which suits a serverless function.
 */

export const MCP_PROTOCOL_VERSIONS = ['2025-11-25', '2025-06-18', '2025-03-26', '2024-11-05'];

export interface McpTool {
  name: string;
  title: string;
  description: string;
  inputSchema: Record<string, unknown>;
  run: (args: Record<string, unknown>, ctx: McpContext) => Promise<unknown>;
}

/** Per-request values a tool may need, such as the platform's model-gateway token. */
export interface McpContext {
  gatewayToken?: string;
}

export interface McpServerInfo {
  name: string;
  title: string;
  version: string;
  instructions: string;
}

type Rpc = { jsonrpc?: string; id?: string | number | null; method?: string; params?: any };

const err = (id: Rpc['id'], code: number, message: string) => ({ jsonrpc: '2.0', id: id ?? null, error: { code, message } });

async function one(msg: Rpc, tools: McpTool[], info: McpServerInfo, ctx: McpContext): Promise<object | null> {
  if (!msg || typeof msg !== 'object' || msg.jsonrpc !== '2.0' || typeof msg.method !== 'string') {
    return err(msg?.id, -32600, 'Invalid Request');
  }
  const isNotification = msg.id === undefined;
  if (isNotification) return null;
  const ok = (result: object) => ({ jsonrpc: '2.0', id: msg.id, result });

  switch (msg.method) {
    case 'initialize': {
      const asked = String(msg.params?.protocolVersion || '');
      return ok({
        protocolVersion: MCP_PROTOCOL_VERSIONS.includes(asked) ? asked : MCP_PROTOCOL_VERSIONS[0],
        capabilities: { tools: { listChanged: false } },
        serverInfo: { name: info.name, title: info.title, version: info.version },
        instructions: info.instructions,
      });
    }
    case 'ping':
      return ok({});
    case 'tools/list':
      return ok({
        tools: tools.map(({ name, title, description, inputSchema }) => ({
          name,
          title,
          description,
          inputSchema,
          annotations: { readOnlyHint: true, openWorldHint: true },
        })),
      });
    case 'tools/call': {
      const tool = tools.find((t) => t.name === msg.params?.name);
      if (!tool) return err(msg.id, -32602, `Unknown tool: ${String(msg.params?.name)}`);
      try {
        const data = await tool.run(msg.params?.arguments || {}, ctx);
        const isError = !!(data && typeof data === 'object' && (data as any).ok === false);
        return ok({
          content: [{ type: 'text', text: JSON.stringify(data, null, 2) }],
          structuredContent: Array.isArray(data) ? { items: data } : data,
          isError,
        });
      } catch (e: any) {
        return ok({ content: [{ type: 'text', text: `Tool failed: ${e?.message || 'unknown error'}` }], isError: true });
      }
    }
    case 'resources/list':
      return ok({ resources: [] });
    case 'prompts/list':
      return ok({ prompts: [] });
    default:
      return err(msg.id, -32601, `Method not found: ${msg.method}`);
  }
}

/** The JSON-RPC response for a POST body, or null when it held only notifications (answer 202). */
export async function handleMcp(body: unknown, tools: McpTool[], info: McpServerInfo, ctx: McpContext = {}): Promise<object | object[] | null> {
  if (Array.isArray(body)) {
    if (!body.length) return err(null, -32600, 'Invalid Request');
    const out = (await Promise.all(body.map((m) => one(m, tools, info, ctx)))).filter(Boolean) as object[];
    return out.length ? out : null;
  }
  if (!body || typeof body !== 'object') return err(null, -32700, 'Parse error');
  return one(body as Rpc, tools, info, ctx);
}
