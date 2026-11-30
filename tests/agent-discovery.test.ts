import { test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { handleMcp, type McpTool } from '../lib/mcp';
import { aiCatalog, mcpServerCard } from '../lib/agent-discovery';
import { PRODUCT_CARDS_URI, PRODUCT_CARDS_VIEW } from '../lib/mcp-app-view';
import { SITE_URL } from '../lib/seo';

const nextConfig = require(path.join(process.cwd(), 'next.config.js')).base;

const search: McpTool = {
  name: 'search',
  title: 'Search',
  description: 'd',
  inputSchema: { type: 'object' },
  _meta: { ui: { resourceUri: PRODUCT_CARDS_URI } },
  run: async () => ({ ok: true, products: [] }),
};
const plain: McpTool = { name: 'plain', title: 'Plain', description: 'd', inputSchema: { type: 'object' }, run: async () => ({ ok: true }) };
const info = { name: 't', title: 'T', version: '1', instructions: 'i', resources: [PRODUCT_CARDS_VIEW] };

test('the server card lists the endpoint, transport and the same tools tools/list returns', async () => {
  const card: any = mcpServerCard(info, [search, plain], 'desc');
  assert.equal(card.endpoint, `${SITE_URL}/mcp`);
  assert.equal(card.transport, 'streamable-http');
  assert.deepEqual(card.remotes, [{ type: 'streamable-http', url: `${SITE_URL}/mcp` }]);
  const list: any = await handleMcp({ jsonrpc: '2.0', id: 1, method: 'tools/list' }, [search, plain], info);
  assert.deepEqual(card.tools, list.result.tools);
  assert.deepEqual(card.resources.map((r: any) => r.uri), [PRODUCT_CARDS_URI]);
});

test('the AI catalog points at the server card, the OpenAPI contract and llms.txt', () => {
  const c: any = aiCatalog('Shopli');
  const host = new URL(SITE_URL).host;
  assert.equal(c.specVersion, '1.0');
  assert.deepEqual(c.host, { displayName: 'Shopli', identifier: `did:web:${host}` });
  assert.deepEqual(
    c.entries.map((e: any) => [e.type, e.url]),
    [
      ['application/mcp-server-card+json', `${SITE_URL}/mcp/server-card`],
      ['application/openapi+json', `${SITE_URL}/openapi.json`],
      ['text/markdown', `${SITE_URL}/llms.txt`],
    ]
  );
  assert.equal(c.entries[0].identifier, `urn:air:${host.replace(/^www\./, '')}:mcp`);
});

test('/mcp, the server card paths and the catalog are routed before the region route', async () => {
  const { beforeFiles } = await nextConfig.rewrites();
  const dest = (source: string) => beforeFiles.find((r: any) => r.source === source)?.destination;
  assert.equal(dest('/mcp'), '/api/mcp');
  for (const p of ['/mcp/server-card', '/.well-known/mcp/server-card.json', '/.well-known/mcp.json']) assert.equal(dest(p), '/api/mcp/server-card', p);
  assert.equal(dest('/.well-known/ai-catalog.json'), '/api/ai-catalog');
});

test('every response links the catalog, and pages with a markdown mirror keep those links next to it', async () => {
  const rules: Array<{ source: string; headers: Array<{ key: string; value: string }> }> = await nextConfig.headers();
  const links = rules.filter((r) => r.headers.some((h) => h.key === 'Link'));
  assert.equal(links[0].source, '/:path*', 'the sitewide Link rule comes first, so page rules can replace it');
  for (const r of links) {
    const v = r.headers.find((h) => h.key === 'Link')!.value;
    assert.match(v, /<\/\.well-known\/ai-catalog\.json>; rel="ai-catalog"/, r.source);
    assert.match(v, /<\/openapi\.json>; rel="service-desc"/, r.source);
  }
  assert.ok(links.some((r) => /rel="alternate"; type="text\/markdown"/.test(r.headers[0].value) && r.source.includes('product')));
});

test('MCP Apps: the product cards view is listed, readable, and named by the tool', async () => {
  const init: any = await handleMcp({ jsonrpc: '2.0', id: 1, method: 'initialize', params: {} }, [search], info);
  assert.ok(init.result.capabilities.resources);
  const list: any = await handleMcp({ jsonrpc: '2.0', id: 2, method: 'resources/list' }, [search], info);
  assert.deepEqual(list.result.resources.map((r: any) => [r.uri, r.mimeType, 'text' in r]), [[PRODUCT_CARDS_URI, 'text/html;profile=mcp-app', false]]);
  const read: any = await handleMcp({ jsonrpc: '2.0', id: 3, method: 'resources/read', params: { uri: PRODUCT_CARDS_URI } }, [search], info);
  const html: string = read.result.contents[0].text;
  assert.match(html, /ui\/initialize/);
  assert.match(html, /ui\/notifications\/tool-result/);
  assert.doesNotMatch(html, /<script[^>]+src=/, 'the view loads no outside script');
  const missing: any = await handleMcp({ jsonrpc: '2.0', id: 4, method: 'resources/read', params: { uri: 'ui://nope' } }, [search], info);
  assert.equal(missing.error.code, -32002);
  const tools: any = await handleMcp({ jsonrpc: '2.0', id: 5, method: 'tools/list' }, [search, plain], info);
  assert.deepEqual(tools.result.tools.map((t: any) => t._meta?.ui?.resourceUri ?? null), [PRODUCT_CARDS_URI, null]);
  const bare: any = await handleMcp({ jsonrpc: '2.0', id: 6, method: 'initialize', params: {} }, [plain], { ...info, resources: undefined });
  assert.equal(bare.result.capabilities.resources, undefined);
});
